import type { BridgeTransport } from '../bridge/client';
import { pickerBridgeProfile } from '../bridge/profile';
import { SeatLayerController } from '../controller';
import { SeatLayerError } from '../errors';
import { asInteger, asObject, type JsonObject, type JsonValue } from '../json';
import type { SeatLayerConfiguration } from '../types';
import type { SeatLayerPickerMapTheme, SeatLayerThemeMode } from './theme';
import { decodeSeatLayerPickerCheckoutHandoff, decodeSeatLayerPickerSnapshot, decodeSeatLayerSeatView } from './decode';
import { seatLayerAllFloors } from './models';
import { seatLayerPickerViewCapability } from './surfaces';
import { rememberSeatLayerPickerFailure } from './failureLog';
import { refusedGAHold } from './generalAdmissionAmounts';
import { sameSeatView } from './seat-view';
import type {
  SeatLayerPickerBridgeOptions,
  SeatLayerPickerCheckoutHandoff,
  SeatLayerPickerReadyInfo,
  SeatLayerPickerSnapshot,
  SeatLayerPickerViewportInsets,
  SeatLayerSeatView,
} from './models';
import { SeatLayerPickerCommandDispatch } from './controllerDispatch';
import { SeatLayerPickerGACandidateStore, type SeatLayerPickerGACandidate } from './ga-candidate-store';
import { seatLayerPickerHoldOwnershipCode } from './holdOwnership';
import { SeatLayerPickerSnapshotStore } from './snapshot-store';
import { rememberSeatLayerPickerCheckoutCount } from './suites';
import {
  validateBoolean,
  validateMapTheme,
  validateNonEmpty,
  validateOptions,
  validatePositiveInteger,
  validateStrings,
  validateThemeMode,
  validateViewportInsets,
} from './validation';

const nativeChromeCapability = 'native-chrome-contract-v1';
const viewportInsetsCapability = 'viewport-insets-v1';

export interface SeatLayerPickerControllerOptions {
  readonly revisionWaitMs?: number;
}

/** Structural GA click state; resolve its display data from the current snapshot. */
export type { SeatLayerPickerGACandidate } from './ga-candidate-store';

/** Headless protocol-2 controller. Apps own all chrome and render the snapshot. */
export class SeatLayerPickerControllerCore {
  private readonly snapshots = new SeatLayerPickerSnapshotStore();
  private readonly ownsMapController: boolean;
  private readonly dispatch: SeatLayerPickerCommandDispatch;
  protected disposed = false;
  private unsubscribe: (() => void) | undefined;
  private gaClickUnsubscribe: (() => void) | undefined;
  private readonly gaCandidates = new SeatLayerPickerGACandidateStore(
    () =>
      !this.disposed &&
      this.mapController.isReady &&
      this.mapController.supportsPickerCapability('ga') &&
      this.mapController.supportsPickerEvent('ga.click') &&
      this.mapController.supportsPickerCommand('picker.holdGA'),
    () => this.snapshots.getSnapshot(),
  );
  private readonly seatViewListeners = new Set<() => void>();
  private currentSeatView: SeatLayerSeatView | undefined;
  private checkoutInFlight: Promise<SeatLayerPickerCheckoutHandoff> | undefined;
  readonly mapController: SeatLayerController;

  constructor(
    mapController: SeatLayerController | undefined = undefined,
    options: SeatLayerPickerControllerOptions = {},
  ) {
    this.ownsMapController = mapController === undefined;
    this.mapController = mapController ?? new SeatLayerController();
    this.dispatch = new SeatLayerPickerCommandDispatch(
      () => this.disposed,
      options.revisionWaitMs ?? 2_000,
    );
    this.unsubscribe = this.mapController.on(
      'unknownEvent',
      ({ name, payload }) => {
        if (
          name === 'picker.snapshot' &&
          this.mapController.isReady &&
          this.mapController.supportsPickerEvent('picker.snapshot')
        ) {
          const decoded = decodeSeatLayerPickerSnapshot(
            asObject(payload)?.snapshot ?? payload,
          );
          const readySnapshot = (
            this.mapController.readyInfo as SeatLayerPickerReadyInfo | undefined
          )?.snapshot;
          if (
            decoded &&
            (readySnapshot === undefined ||
              readySnapshot.sessionId === decoded.sessionId)
          ) {
            this.applyPickerSnapshot(decoded);
          }
        }
        if (
          name === 'seatView.changed' &&
          this.mapController.supportsPickerCapability(
            'native-seat-view-chrome-v1',
          ) &&
          this.mapController.supportsPickerEvent('seatView.changed')
        ) {
          const next = decodeSeatLayerSeatView(asObject(payload)?.seatView);
          if (!sameSeatView(next, this.currentSeatView)) {
            this.currentSeatView = next;
            this.notifySeatViewListeners();
          }
        }
      },
    );
    this.gaClickUnsubscribe = this.mapController.on('gaClick', (area) => this.gaCandidates.accept(area.id));
  }

  getSnapshot = (): SeatLayerPickerSnapshot | undefined =>
    this.snapshots.getSnapshot();

  subscribe = (listener: () => void): () => void =>
    this.snapshots.subscribe(listener);

  getGACandidate = (): SeatLayerPickerGACandidate | undefined => this.gaCandidates.getSnapshot();

  subscribeGACandidate = (listener: () => void): (() => void) => this.gaCandidates.subscribe(listener);

  /** Clears one exact click so an earlier prompt cannot dismiss a newer click. */
  clearGACandidate = (clickEpoch: number): boolean => {
    return this.gaCandidates.clearExact(clickEpoch);
  };

  getSeatView = (): SeatLayerSeatView | undefined => {
    return this.supportsNativeSeatViewChrome ? this.currentSeatView : undefined;
  };

  subscribeSeatView = (listener: () => void): () => void => {
    this.seatViewListeners.add(listener);
    return () => this.seatViewListeners.delete(listener);
  };

  get supportsFloorStack(): boolean {
    return this.available('floor-stack-v1', 'picker.setFloor');
  }

  get supportsViewportInsets(): boolean {
    return this.available(viewportInsetsCapability, 'picker.setViewportInsets');
  }

  get supportsVenue3D(): boolean {
    return this.available('venue-3d-v1', 'picker.setBuyerView');
  }

  get supportsSeatView(): boolean {
    return this.available('seat-view-v1', 'picker.openSeatView');
  }

  get supportsNativeSeatViewChrome(): boolean {
    return this.mapController.isReady &&
      this.mapController.supportsPickerCapability(
        'native-seat-view-chrome-v1',
      ) &&
      this.mapController.supportsPickerEvent('seatView.changed');
  }

  showAllFloors(): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.available('floor-stack-v1', 'picker.setFloor')
      ? this.setFloor(seatLayerAllFloors)
      : Promise.resolve(undefined);
  }
  beginHandshake(
    transport: BridgeTransport,
    configuration: SeatLayerConfiguration,
    options: SeatLayerPickerBridgeOptions = {},
  ): Promise<SeatLayerPickerReadyInfo> {
    if (this.disposed) return Promise.reject(SeatLayerError.destroyed());
    if (
      typeof configuration.event !== 'string' ||
      !configuration.event.trim()
    ) {
      return Promise.reject(
        new SeatLayerError(
          'bad_payload',
          'SeatLayer configuration.event is required.',
        ),
      );
    }
    let safeConfig: SeatLayerPickerBridgeOptions['config'];
    try {
      safeConfig = this.startConfig(configuration, pickerBridgeProfile(options).config);
    } catch (error) {
      return Promise.reject(
        error instanceof SeatLayerError
          ? error
          : new SeatLayerError(
            'bad_payload',
            'SeatLayer picker bridge config is invalid.',
          ),
      );
    }
    this.snapshots.clear();
    this.gaCandidates.reset();
    if (this.currentSeatView !== undefined) {
      this.currentSeatView = undefined;
      this.notifySeatViewListeners();
    }
    return this.mapController
      .beginPickerHandshake(transport, configuration, {
        config: safeConfig,
      })
      .then((ready) => {
        if (ready.snapshot) this.applyPickerSnapshot(ready.snapshot);
        this.onPageStarted();
        return ready;
      });
  }
  synchronize(): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.mutation('picker.getSnapshot');
  }
  clearSelection(): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.mutation('picker.clearSelection');
  }
  removeObject(label: string): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.guard(
      validateNonEmpty('label', label),
      () => this.mutation('picker.removeCartLine', { label }),
    );
  }
  setSeatTier(
    seatId: string,
    tierId: string | null,
  ): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.guard(
      validateNonEmpty('seatId', seatId) ??
        (tierId === null ? undefined : validateNonEmpty('tierId', tierId)),
      () => this.mutation('picker.setSeatTier', { seatId, tierId }),
    );
  }
  selectObjects(
    objects: string[],
  ): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.guard(
      validateStrings('objects', objects),
      () => this.mutation('picker.selectObjects', { objects }),
    );
  }
  deselectObjects(
    objects: string[],
  ): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.guard(
      validateStrings('objects', objects),
      () => this.mutation('picker.deselectObjects', { objects }),
    );
  }
  setMaxSelection(
    maxSelection: number,
  ): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.guard(
      validatePositiveInteger('maxSelection', maxSelection),
      () => this.mutation('picker.setMaxSelection', { maxSelection }),
    );
  }
  setFloor(floorId: string): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.guard(
      validateNonEmpty('floorId', floorId),
      () => this.mutation('picker.setFloor', { floorId }),
    );
  }
  selectCategories(
    categoryKeys: string[],
  ): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.guard(
      validateStrings('categoryKeys', categoryKeys),
      () => this.mutation('picker.selectCategories', { categoryKeys }),
    );
  }
  deselectCategories(
    categoryKeys: string[],
  ): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.guard(
      validateStrings('categoryKeys', categoryKeys),
      () => this.mutation('picker.deselectCategories', { categoryKeys }),
    );
  }
  setSelectableObjects(
    objects: string[] | null,
  ): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.guard(
      objects === null ? undefined : validateStrings('objects', objects),
      () => this.mutation('picker.setSelectableObjects', { objects }),
    );
  }
  setCategoryFilter(
    categoryKeys: string[],
    focus = false,
  ): Promise<SeatLayerPickerSnapshot | undefined> {
    const error = Array.isArray(categoryKeys) && categoryKeys.length === 0
      ? undefined
      : validateStrings('categoryKeys', categoryKeys);
    const payload = {
      categoryKeys: Array.isArray(categoryKeys) && categoryKeys.length > 0
        ? categoryKeys
        : null,
      ...(focus ? { focus: true } : {}),
    };
    return this.guard(
      error,
      () => this.mutation('picker.setCategoryFilter', payload),
    );
  }
  setLimitedViewHidden(
    hidden: boolean,
  ): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.guard(
      validateBoolean('hidden', hidden),
      () => this.mutation('picker.setLimitedViewFilter', { on: hidden }),
    );
  }
  setAccessibilityFilter(
    types: string[],
  ): Promise<SeatLayerPickerSnapshot | undefined> {
    const error = Array.isArray(types) && types.length === 0
      ? undefined
      : validateStrings('types', types);
    const payload = {
      types: Array.isArray(types) && types.length > 0 ? types : null,
    };
    return this.guard(
      error,
      () => this.mutation('picker.setAccessibilityFilter', payload),
    );
  }
  focusSection(
    sectionId: string,
  ): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.guard(
      validateNonEmpty('sectionId', sectionId),
      () => this.mutation('picker.focusSection', { sectionId }),
    );
  }
  overview(): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.mutation('picker.overview');
  }
  setRung(rung: string): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.guard(
      validateNonEmpty('rung', rung),
      () => this.mutation('picker.setRung', { rung }),
    );
  }
  setColorblindSafe(on: boolean): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.guard(
      validateBoolean('on', on),
      () => this.mutation('picker.setColorblindSafe', { on }),
    );
  }
  setViewMode(mode: string): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.guard(
      validateNonEmpty('mode', mode),
      () => this.mutation('picker.setViewMode', { mode }),
    );
  }
  setBuyerView(
    view: string,
    options: { flyToSeatId?: string; resetView?: boolean } = {},
  ): Promise<SeatLayerPickerSnapshot | undefined> {
    const optionsError = validateOptions(options);
    if (optionsError) return Promise.reject(optionsError);
    const error = validateNonEmpty('view', view) ??
      (options.flyToSeatId === undefined
        ? undefined
        : validateNonEmpty('flyToSeatId', options.flyToSeatId)) ??
      (options.resetView === undefined
        ? undefined
        : validateBoolean('resetView', options.resetView));
    const payload = {
      view,
      ...(options.flyToSeatId === undefined
        ? {}
        : { flyToSeatId: options.flyToSeatId }),
      ...(options.resetView ? { resetView: true } : {}),
    };
    return this.guard(
      error,
      () => this.optionalSurface(seatLayerPickerViewCapability(view, this.supportsVenue3D), 'picker.setBuyerView', payload),
    );
  }
  openSeatView(seatId: string): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.guard(
      validateNonEmpty('seatId', seatId),
      () =>
        this.optionalSurface('seat-view-v1', 'picker.openSeatView', { seatId }),
    );
  }
  set3DNavigationMode(
    mode: string,
  ): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.guard(
      validateNonEmpty('mode', mode),
      () =>
        this.optionalSurface(
          'venue-3d-controls-v1',
          'picker.setVenue3DNavigationMode',
          { mode },
        ),
    );
  }
  zoomIn(): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.mutation('picker.zoomIn');
  }
  zoomOut(): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.mutation('picker.zoomOut');
  }
  zoomToFit(): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.mutation('picker.zoomToFit');
  }
  setTableQuantity(
    label: string,
    quantity: number,
    options: { ttlMs?: number } = {},
  ): Promise<SeatLayerPickerSnapshot | undefined> {
    const optionsError = validateOptions(options);
    if (optionsError) return Promise.reject(optionsError);
    const error = validateNonEmpty('label', label) ??
      validatePositiveInteger('quantity', quantity) ??
      (options.ttlMs === undefined
        ? undefined
        : validatePositiveInteger('ttlMs', options.ttlMs));
    const payload = {
      label,
      quantity,
      ...(options.ttlMs === undefined ? {} : { ttlMs: options.ttlMs }),
    };
    return this.guard(
      error,
      () => this.mutation('picker.setTableQuantity', payload),
    );
  }
  rejectCheckoutHandoff(handoff: Pick<SeatLayerPickerCheckoutHandoff, 'holdId'>): Promise<SeatLayerPickerSnapshot | undefined> {
    const holdId = handoff?.holdId;
    return this.guard(
      validateNonEmpty('holdId', holdId),
      () => this.mutation('picker.rejectHandoff', { holdId }),
    );
  }
  setLifecycle(state: string): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.guard(
      validateNonEmpty('state', state),
      () =>
        this.mutation('picker.lifecycle', {
          state: state === 'resumed' || state === 'foreground'
            ? 'foreground'
            : 'background',
        }),
    );
  }
  destroy(): Promise<void> {
    return this.serial(async () => {
      await this.command('picker.destroy');
      this.mapController.disconnect(SeatLayerError.destroyed(), false);
      this.dispose();
    });
  }
  bestAvailable(
    qty: number,
    options: {
      categoryKey?: string;
      zoneId?: string;
      preferPremium?: boolean;
      ttlMs?: number;
    } = {},
  ): Promise<SeatLayerPickerSnapshot | undefined> {
    const optionsError = validateOptions(options);
    if (optionsError) return Promise.reject(optionsError);
    const error = validatePositiveInteger('qty', qty) ??
      (options.categoryKey === undefined
        ? undefined
        : validateNonEmpty('categoryKey', options.categoryKey)) ??
      (options.zoneId === undefined
        ? undefined
        : validateNonEmpty('zoneId', options.zoneId)) ??
      (options.ttlMs === undefined
        ? undefined
        : validatePositiveInteger('ttlMs', options.ttlMs)) ??
      (options.preferPremium === undefined
        ? undefined
        : validateBoolean('preferPremium', options.preferPremium));
    const payload = {
      qty,
      ...(options.categoryKey === undefined
        ? {}
        : { categoryKey: options.categoryKey }),
      ...(options.zoneId === undefined ? {} : { zoneId: options.zoneId }),
      preferPremium: options.preferPremium ?? false,
      ...(options.ttlMs === undefined ? {} : { ttlMs: options.ttlMs }),
    };
    return this.guard(
      error,
      () => this.mutation('picker.bestAvailable', payload),
    );
  }
  setGeneralAdmissionQuantity(
    areaId: string,
    quantity: number,
    options: { tierId?: string | null; ttlMs?: number } = {},
  ): Promise<SeatLayerPickerSnapshot | undefined> {
    const optionsError = validateOptions(options);
    if (optionsError) return Promise.reject(optionsError);
    const error = validateNonEmpty('areaId', areaId) ??
      validatePositiveInteger('quantity', quantity) ??
      (options.tierId === undefined || options.tierId === null
        ? undefined
        : validateNonEmpty('tierId', options.tierId)) ??
      (options.ttlMs === undefined
        ? undefined
        : validatePositiveInteger('ttlMs', options.ttlMs));
    const payload = {
      areaId,
      qty: quantity,
      ...(Object.prototype.hasOwnProperty.call(options, 'tierId')
        ? { tierId: options.tierId ?? null }
        : {}),
      ...(options.ttlMs === undefined ? {} : { ttlMs: options.ttlMs }),
    };
    return this.guard(error, () => this.mutation('picker.holdGA', payload, refusedGAHold));
  }
  resumeHold(holdId: string): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.guard(
      validateNonEmpty('holdId', holdId),
      () => this.mutation('picker.resumeHold', { holdId }),
    );
  }
  extendHold(ttlMs?: number): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.guard(
      ttlMs === undefined ? undefined : validatePositiveInteger('ttlMs', ttlMs),
      () =>
        this.mutation(
          'picker.extendHold',
          ttlMs === undefined ? undefined : { ttlMs },
        ),
    );
  }
  abort(): Promise<SeatLayerPickerSnapshot | undefined> {
    return this.mutation('picker.abort');
  }
  setThemeMode(
    mode: SeatLayerThemeMode | null,
    mapTheme?: SeatLayerPickerMapTheme | null,
  ): Promise<void> {
    if (this.disposed) return Promise.reject(SeatLayerError.destroyed());
    const themeError = validateThemeMode(mode) ?? validateMapTheme(mapTheme);
    if (themeError) return Promise.reject(themeError);
    if (!this.mapController.supportsPickerCommand('picker.setThemeMode')) {
      return Promise.resolve();
    }
    const payload: JsonObject = mapTheme === undefined ||
        !this.mapController.supportsPickerCapability(nativeChromeCapability)
      ? { mode }
      : { mode, mapTheme: mapTheme as JsonObject | null };
    return this.presentation('picker.setThemeMode', payload);
  }
  setMapInteractionEnabled(enabled: boolean): Promise<void> {
    if (this.disposed) return Promise.reject(SeatLayerError.destroyed());
    const error = validateBoolean('enabled', enabled);
    if (error) return Promise.reject(error);
    return this.mapController.supportsPickerCommand(
        'picker.setInteractionEnabled',
      )
      ? this.presentation('picker.setInteractionEnabled', { enabled })
      : Promise.resolve();
  }
  setViewportInsets(
    insets: SeatLayerPickerViewportInsets | null,
  ): Promise<void> {
    if (this.disposed) return Promise.reject(SeatLayerError.destroyed());
    const error = validateViewportInsets(insets);
    if (error) return Promise.reject(error);
    if (
      !this.mapController.supportsPickerCapability(viewportInsetsCapability) ||
      !this.mapController.supportsPickerCommand('picker.setViewportInsets')
    ) {
      return Promise.resolve();
    }
    const clamp = (value: number) =>
      Number.isFinite(value) && value >= 0 ? value : 0;
    const payload: JsonObject = insets === null ? { insets: null } : {
      top: clamp(insets.top),
      right: clamp(insets.right),
      bottom: clamp(insets.bottom),
      left: clamp(insets.left),
      ...(insets.corner === undefined ? {} : {
        corner: { width: clamp(insets.corner.width), height: clamp(insets.corner.height) },
      }),
    };
    return this.presentation('picker.setViewportInsets', payload);
  }
  checkout(ttlMs?: number): Promise<SeatLayerPickerCheckoutHandoff> {
    if (this.disposed) return Promise.reject(SeatLayerError.destroyed());
    const invalidTtl = ttlMs === undefined
      ? undefined
      : validatePositiveInteger('ttlMs', ttlMs);
    if (invalidTtl) return Promise.reject(invalidTtl);
    if (this.checkoutInFlight) return this.checkoutInFlight;
    const flight = this.serial(async () => {
      const result = await this.continueWithEverySelectedSeat(ttlMs);
      await this.applyMutationResult(result);
      const handoff = decodeSeatLayerPickerCheckoutHandoff(
        asObject(result)?.handoff,
      );
      if (!handoff) {
        throw new SeatLayerError(
          'bad_payload',
          'picker.continue returned no checkout handoff.',
        );
      }
      rememberSeatLayerPickerCheckoutCount(handoff, this.getSnapshot()?.cartCountText);
      this.onCheckoutHandoff(handoff);
      return handoff;
    });
    this.checkoutInFlight = flight;
    void flight
      .finally(() => {
        if (this.checkoutInFlight === flight) {
          this.checkoutInFlight = undefined;
        }
      })
      .catch(() => {});
    return flight;
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.dispatch.cancelAll();
    this.unsubscribe?.();
    this.unsubscribe = undefined;
    this.gaClickUnsubscribe?.();
    this.gaClickUnsubscribe = undefined;
    this.gaCandidates.dispose();
    this.seatViewListeners.clear();
    if (this.ownsMapController) this.mapController.dispose();
  }
  protected mutation(
    command: string,
    payload?: JsonValue,
    refusal?: (result: JsonValue | undefined) => SeatLayerError | undefined,
  ): Promise<SeatLayerPickerSnapshot | undefined> {
    if (this.disposed) return Promise.reject(SeatLayerError.destroyed());
    return this.serial(async () => {
      const result = await this.command(command, payload);
      const snapshot = await this.applyMutationResult(result);
      const refused = refusal?.(result);
      if (refused) throw refused;
      return snapshot;
    });
  }
  private optionalSurface(
    capability: string,
    command: string,
    payload?: JsonValue,
  ): Promise<SeatLayerPickerSnapshot | undefined> {
    if (this.disposed) return Promise.reject(SeatLayerError.destroyed());
    return this.available(capability, command)
      ? this.mutation(command, payload)
      : Promise.resolve(undefined);
  }
  protected presentation(command: string, payload?: JsonValue): Promise<void> {
    return this.serial(async () => {
      await this.command(command, payload);
    });
  }
  /**
   * `picker.continue`, and the one refusal it answers by replacing the hold.
   *
   * BACK FROM CHECKOUT WITH MORE SEATS. A hold handed off to the host is
   * checkout's, and a runtime asked to continue with a selection the hold does
   * not cover refuses with `hold_selection_mismatch`. That refusal is right
   * when a cart control tries to grow or shrink the hold behind checkout's
   * back, and wrong here: the host is the one asking to continue again, over a
   * cart the buyer can see. So the hold is REPLACED with the whole selection —
   * the runtime's own hold call carries every held seat along with the new
   * ones — and the handoff is asked for again. A retry that is refused in turn
   * throws, so §3.13.13 still says the state for a hold the picker genuinely
   * may not touch.
   *
   * Gated on the hello command table: a runtime that does not advertise `hold`
   * simply keeps the refusal it gave.
   */
  private async continueWithEverySelectedSeat(
    ttlMs: number | undefined,
  ): Promise<JsonValue | undefined> {
    const payload = ttlMs === undefined ? undefined : { ttlMs };
    try {
      return await this.command('picker.continue', payload);
    } catch (error) {
      if (
        seatLayerPickerHoldOwnershipCode(error) !== 'hold_selection_mismatch' ||
        !this.mapController.supportsPickerCommand('hold')
      ) {
        throw error;
      }
      await rememberSeatLayerPickerFailure(this.mapController.hold(ttlMs === undefined ? {} : { ttlMs }), 'hold');
      return await this.command('picker.continue', payload);
    }
  }
  protected command(
    command: string,
    payload?: JsonValue,
  ): Promise<JsonValue | undefined> {
    if (this.disposed) return Promise.reject(SeatLayerError.destroyed());
    if (!this.mapController.supportsPickerCommand(command)) {
      return Promise.reject(
        SeatLayerError.incompatible(
          `The loaded picker does not advertise '${command}'.`,
        ),
      );
    }
    return rememberSeatLayerPickerFailure(this.dispatch.run(
      () => this.mapController.runPickerCommand(command, payload),
    ), command, payload, this.snapshots.getSnapshot());
  }
  protected async applyMutationResult(
    result: JsonValue | undefined,
  ): Promise<SeatLayerPickerSnapshot | undefined> {
    const snapshot = this.snapshots.ingest(
      asObject(result)?.snapshot ?? result,
    );
    if (snapshot) this.gaCandidates.reconcile();
    const target = asInteger(asObject(result)?.revision);
    if (
      target !== undefined &&
      (this.snapshots.getSnapshot()?.revision ?? -1) < target
    ) {
      await this.awaitRevision(target);
    }
    return snapshot ?? this.snapshots.getSnapshot();
  }
  private async awaitRevision(target: number): Promise<void> {
    const reached = () => (this.snapshots.getSnapshot()?.revision ?? -1) >= target;
    if (reached()) return;
    await this.dispatch.awaitRevision(reached, this.subscribe);
    if (!reached()) {
      const result = await this.command('picker.getSnapshot');
      const snapshot = this.snapshots.ingest(
        asObject(result)?.snapshot ?? result,
      );
      if (snapshot) this.gaCandidates.reconcile();
      if (!reached()) {
        throw new SeatLayerError(
          'bad_payload',
          `picker.getSnapshot did not reach revision ${target}.`,
        );
      }
    }
  }
  protected serial<T>(operation: () => Promise<T>): Promise<T> {
    return this.dispatch.serial(operation);
  }
  /** Clears runtime-derived state before the same controller starts a new chart. */
  protected resetForRuntimeReload(): void {
    this.snapshots.clear();
    this.gaCandidates.reset();
    if (this.currentSeatView !== undefined) {
      this.currentSeatView = undefined;
      this.notifySeatViewListeners();
    }
  }
  /**
   * The one moment the hold id crosses to this side (§4.8). Subclasses retain
   * it so a later release can name the hold; ordinary snapshots never do.
   */
  protected onCheckoutHandoff(_handoff: SeatLayerPickerCheckoutHandoff): void {}
  /** What a page is started with, and the moment it is ready. */
  protected startConfig(_configuration: SeatLayerConfiguration, config: JsonObject | undefined): JsonObject | undefined {
    return config;
  }
  protected onPageStarted(): void {}
  protected available(capability: string, command: string): boolean {
    return this.mapController.isReady &&
      this.mapController.supportsPickerCapability(capability) &&
      this.mapController.supportsPickerCommand(command);
  }
  private applyPickerSnapshot(snapshot: SeatLayerPickerSnapshot): boolean {
    const applied = this.snapshots.apply(snapshot);
    if (applied) this.gaCandidates.reconcile();
    return applied;
  }
  protected guard<T>(
    error: SeatLayerError | undefined,
    next: () => Promise<T>,
  ): Promise<T> {
    return error ? Promise.reject(error) : next();
  }
  private notifySeatViewListeners(): void {
    for (const listener of this.seatViewListeners) {
      listener();
    }
  }
}
