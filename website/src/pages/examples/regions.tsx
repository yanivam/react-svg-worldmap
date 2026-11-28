import * as React from "react";
import Layout from "@theme/Layout";
import CodeBlock from "@theme/CodeBlock";

import Map from "@site/src/components/Regions";
import Source from "!!raw-loader!@site/src/components/Regions";
import styles from "./styles.module.css";

export default function RegionsExample(): JSX.Element {
  return (
    <Layout title="States and provinces example">
      <main id="main-content" className={styles.mainWide}>
        <p className={styles.intro}>
          Zoom in (double-click, drag, or use the buttons) to see the states and
          provinces of the countries in view, and every cloud region:{" "}
          <span style={{ color: "#FF9900" }}>●</span> AWS,{" "}
          <span style={{ color: "#0078D4" }}>●</span> Azure,{" "}
          <span style={{ color: "#EA4335" }}>●</span> Google Cloud.
        </p>
        <Map />
        <div className={styles.code}>
          <CodeBlock className="language-tsx">{Source}</CodeBlock>
        </div>
      </main>
    </Layout>
  );
}
