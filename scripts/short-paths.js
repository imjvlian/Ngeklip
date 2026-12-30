const { withAppBuildGradle } = require("expo/config-plugins");

// Keep Ninja's generated object paths below the Windows MAX_PATH limit.
module.exports = (config) =>
  withAppBuildGradle(config, (result) => {
    const gradle = result.modResults;
    if (!gradle.contents.includes("CMAKE_OBJECT_PATH_MAX")) {
      gradle.contents = gradle.contents.replace(
        "defaultConfig {",
        `defaultConfig {
        externalNativeBuild {
            cmake { arguments "-DCMAKE_OBJECT_PATH_MAX=250" }
        }`,
      );
    }
    return result;
  });

