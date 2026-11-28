// Compiled only into test builds of the example: `withTestNetBlock.js` adds
// this file when the iOS project is prepared with SEATLAYER_TEST_NETBLOCK=1.
//
// It sends the app's network through the blocking proxy on the Mac
// (`proxy.mjs`) before React Native starts: the default web view data store,
// which the SDK's map uses, the session behind Expo's `fetch`, and React
// Native's own (XMLHttpRequest, images). A test build launched without
// SEATLAYER_TEST_PROXY_PORT stops here, before any request.
#import <Foundation/Foundation.h>
#import <objc/message.h>
#import <Network/Network.h>
#import <Network/NSURLSession+Network.h>
#import <WebKit/WebKit.h>

#if __has_include(<React/RCTHTTPRequestHandler.h>)
#import <React/RCTHTTPRequestHandler.h>
#elif __has_include(<RCTNetwork/RCTHTTPRequestHandler.h>)
#import <RCTNetwork/RCTHTTPRequestHandler.h>
#else
typedef NSURLSessionConfiguration * (^NSURLSessionConfigurationProvider)(void);
extern void RCTSetCustomNSURLSessionConfigurationProvider(NSURLSessionConfigurationProvider provider);
#endif

@interface SeatLayerTestNetBlock : NSObject
@end

@implementation SeatLayerTestNetBlock

+ (void)load
{
  NSString *port = NSProcessInfo.processInfo.environment[@"SEATLAYER_TEST_PROXY_PORT"];
  if (port.intValue <= 0 || port.intValue > 65535) {
    NSLog(@"SeatLayerTestNetBlock: SEATLAYER_TEST_PROXY_PORT is required in a test build");
    abort();
  }
  if (@available(iOS 17.0, *)) {
    nw_endpoint_t proxyEndpoint = nw_endpoint_create_host("127.0.0.1", port.UTF8String);
    nw_proxy_config_t proxy = nw_proxy_config_create_http_connect(proxyEndpoint, NULL);
    // The SDK's map leaves `incognito` and `cacheEnabled` at their defaults,
    // so react-native-webview gives it the default data store.
    WKWebsiteDataStore.defaultDataStore.proxyConfigurations = @[ proxy ];
    NSURLSessionConfigurationProvider proxied = ^NSURLSessionConfiguration * {
      NSURLSessionConfiguration *configuration = NSURLSessionConfiguration.defaultSessionConfiguration;
      configuration.HTTPCookieStorage = NSHTTPCookieStorage.sharedHTTPCookieStorage;
      configuration.proxyConfigurations = @[ proxy ];
      return configuration;
    };
    RCTSetCustomNSURLSessionConfigurationProvider(proxied);
    // Expo replaces the global `fetch` with its own module and session; its
    // hook is looked up by name, so this file needs no Expo header.
    Class expoFetch = NSClassFromString(@"EXFetchCustomExtension");
    SEL setProvider = NSSelectorFromString(@"setCustomURLSessionConfigurationProvider:");
    if (expoFetch != Nil && [expoFetch respondsToSelector:setProvider]) {
      ((void (*)(id, SEL, id))objc_msgSend)(expoFetch, setProvider, proxied);
    }
  } else {
    NSLog(@"SeatLayerTestNetBlock: a test build needs iOS 17 or later");
    abort();
  }
}

@end
