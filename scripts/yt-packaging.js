const { withGradleProperties } = require("expo/config-plugins");

// Android must extract the bundled Python and FFmpeg executables.
module.exports = (config) =>
  withGradleProperties(config, (result) => {
    const key = "expo.useLegacyPackaging";
    result.modResults = result.modResults.filter((item) => item.key !== key);
    result.modResults.push({ type: "property", key, value: "true" });
    return result;
  });
