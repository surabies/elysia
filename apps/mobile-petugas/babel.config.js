module.exports = function (api) {
  api.cache(true);

  const cssInteropPreset = require("react-native-css-interop/babel")();
  const resolvedCssInteropPlugins = cssInteropPreset.plugins.map((plugin) => {
    if (typeof plugin === "string") {
      return require.resolve(plugin);
    }
    if (Array.isArray(plugin) && typeof plugin[0] === "string") {
      return [require.resolve(plugin[0]), ...plugin.slice(1)];
    }
    return plugin;
  });

  return {
    presets: [
      [
        require.resolve("babel-preset-expo"),
        { jsxImportSource: "nativewind" },
      ],
      () => ({
        plugins: [
          require.resolve("@babel/plugin-transform-class-static-block"),
          ...resolvedCssInteropPlugins,
        ],
      }),
    ],
  };
};
