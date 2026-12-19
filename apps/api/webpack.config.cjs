// Nest CLI가 쓰는 webpack 설정이에요 (nest-cli.json). 왜 webpack + SWC인지는 docs/exec-plans/active/002-backend.md 설계 메모 참고.
// - SWC가 TS를 변환하면서 데코레이터 메타데이터(Nest DI에 필요)를 만들어요.
// - @chagok/contracts·domain은 TS 소스를 그대로 export해서 node가 직접 못 읽어요 → 번들에 포함해요.
// - 나머지 node_modules(nest, prisma, pg, zod …)는 번들하지 않고 런타임에 require해요.
const path = require("node:path");

const nodeExternals = require("webpack-node-externals");

module.exports = (options) => ({
  entry: options.entry,
  mode: options.mode,
  devtool: options.devtool,
  target: "node",
  output: { path: options.output.path, filename: "main.js" },
  resolve: { extensions: [".ts", ".js"] },
  externals: [
    nodeExternals({
      modulesDir: path.resolve(__dirname, "node_modules"),
      allowlist: [/^@chagok\//],
    }),
  ],
  module: {
    rules: [
      {
        test: /\.ts$/,
        exclude: /node_modules/,
        use: {
          loader: "swc-loader",
          options: {
            jsc: {
              target: "es2022",
              parser: { syntax: "typescript", decorators: true },
              transform: { legacyDecorator: true, decoratorMetadata: true },
              keepClassNames: true,
            },
            module: { type: "commonjs" },
          },
        },
      },
    ],
  },
  optimization: { nodeEnv: false },
  node: { __dirname: false },
  plugins: options.plugins,
});
