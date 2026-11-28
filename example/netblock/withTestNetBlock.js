// Adds SeatLayerTestNetBlock.m to the iOS app target, only when the project is
// prepared with SEATLAYER_TEST_NETBLOCK=1 (see README.md). Without it this
// plugin changes nothing.
const fs = require('node:fs');
const path = require('node:path');
const { IOSConfig, withXcodeProject } = require('expo/config-plugins');

const fileName = 'SeatLayerTestNetBlock.m';

module.exports = function withTestNetBlock(config) {
  if (process.env.SEATLAYER_TEST_NETBLOCK !== '1') return config;
  return withXcodeProject(config, (mod) => {
    const projectName = IOSConfig.XcodeUtils.getProjectName(mod.modRequest.projectRoot);
    const target = path.join(mod.modRequest.platformProjectRoot, projectName, fileName);
    fs.copyFileSync(path.join(__dirname, fileName), target);
    if (!mod.modResults.hasFile(`${projectName}/${fileName}`)) {
      IOSConfig.XcodeUtils.addBuildSourceFileToGroup({
        filepath: `${projectName}/${fileName}`,
        groupName: projectName,
        project: mod.modResults,
      });
    }
    return mod;
  });
};
