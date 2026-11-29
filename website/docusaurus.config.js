const { themes: prismThemes } = require("prism-react-renderer");

const lightCodeTheme = prismThemes.github;
const darkCodeTheme = prismThemes.vsDark;

/** @type {import('@docusaurus/types').DocusaurusConfig} */
module.exports = {
  title: "React Worldmap",
  tagline:
    "A pure react component to draw a map of world countries. Simple. Free.",
  url: "https://yanivam.github.io",
  baseUrl: "/react-svg-worldmap/",
  favicon: "img/icon.svg",
  onBrokenLinks: "throw",
  markdown: {
    hooks: {
      onBrokenMarkdownLinks: "warn",
    },
  },
  themeConfig: {
    // The sun / moon button in the navbar switches between light and dark
    // mode; the first visit follows the system setting.
    colorMode: {
      defaultMode: "light",
      disableSwitch: false,
      respectPrefersColorScheme: true,
    },
    navbar: {
      title: "react-svg-worldmap",
      logo: {
        alt: "react-svg-worldmap logo",
        src: "img/icon.svg",
      },
      items: [
        {
          type: "doc",
          docId: "introduction",
          position: "left",
          label: "Docs",
        },
        {
          type: "dropdown",
          label: "Examples",
          items: [
            { to: "/examples/regions", label: "States and provinces" },
            {
              to: "/examples/projections-and-themes",
              label: "Projections and themes",
            },
            { to: "/examples/sizing", label: "Sizing" },
            { to: "/examples/custom-style", label: "Custom styles" },
            { to: "/examples/localization", label: "Localization" },
            {
              to: "/examples/tooltips-and-clicks",
              label: "Tooltips and clicks",
            },
            { to: "/examples/links", label: "Binding links" },
            { to: "/examples/text-labels", label: "Text labels" },
            { to: "/examples/zoom", label: "Zoom, pins and labels" },
            { to: "/examples/disputes", label: "Dispute metadata" },
          ],
        },
        {
          href: "https://github.com/yanivam/react-svg-worldmap",
          label: "GitHub",
          position: "right",
        },
      ],
    },
    footer: {
      style: "dark",
      copyright: `Copyright © ${new Date().getFullYear()} Yams. Built with Docusaurus.`,
    },
    prism: {
      theme: lightCodeTheme,
      darkTheme: darkCodeTheme,
    },
  },
  plugins: [
    // The map and the regions package can be local builds, replaced in
    // place without a new version number. Webpack's cache trusts the version
    // of a package in node_modules, so it would keep serving the old build;
    // check these two packages' files instead.
    () => ({
      name: "local-map-packages",
      configureWebpack: () => ({
        snapshot: {
          managedPaths: [
            /^(?<managed>.+?[\\/]node_modules[\\/])(?!react-svg-worldmap)/,
          ],
        },
      }),
    }),
  ],
  presets: [
    [
      "@docusaurus/preset-classic",
      {
        docs: {
          path: "../docs",
          editUrl:
            "https://github.com/yanivam/react-svg-worldmap/edit/main/docs/",
          routeBasePath: "/",
          remarkPlugins: [
            [require("@docusaurus/remark-plugin-npm2yarn"), { sync: true }],
          ],
        },
        blog: false,
        theme: {
          customCss: require.resolve("./src/css/custom.css"),
        },
      },
    ],
  ],
};
