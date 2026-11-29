import * as React from "react";
import Layout from "@theme/Layout";
import CodeBlock from "@theme/CodeBlock";

import Map from "@site/src/components/Regions";
import Source from "!!raw-loader!@site/src/components/Regions";
import { cloudColors, cloudShapes } from "@site/src/data/cloudRegionPins";
import styles from "./styles.module.css";

// The map's pin shapes, for the legend.
const shapePaths = {
  pin: "M 0 8 C -5 1 -6 -4 -6 -7 A 6 6 0 1 1 6 -7 C 6 -4 5 1 0 8 Z",
  square: "M -6 -13 H 6 V -1 H 3 L 0 8 L -3 -1 H -6 Z",
  diamond: "M 0 -15.4 L 7.2 -7 L 0 8 L -7.2 -7 Z",
} as const;
const legend = [
  { name: "AWS", shape: cloudShapes.aws, color: cloudColors.aws },
  { name: "Azure", shape: cloudShapes.azure, color: cloudColors.azure },
  { name: "Google Cloud", shape: cloudShapes.gcp, color: cloudColors.gcp },
];

export default function RegionsExample(): JSX.Element {
  return (
    <Layout title="States and provinces example">
      <main id="main-content" className={styles.mainWide}>
        <p className={styles.intro}>
          Zoom in (double-click, drag, or use the buttons) to see the states and
          provinces of the countries in view, and every cloud region:
        </p>
        <ul className={styles.legend} aria-label="Pins">
          {legend.map(({ name, shape, color }) => (
            <li key={name}>
              <svg
                aria-hidden="true"
                width="12"
                height="16"
                viewBox="-7 -16 14 26">
                <path d={shapePaths[shape]} fill={color} stroke="#fff" />
              </svg>{" "}
              {name}
            </li>
          ))}
        </ul>
        <Map />
        <div className={styles.code}>
          <CodeBlock className="language-tsx">{Source}</CodeBlock>
        </div>
      </main>
    </Layout>
  );
}
