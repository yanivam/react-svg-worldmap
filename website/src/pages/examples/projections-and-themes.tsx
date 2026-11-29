import * as React from "react";
import Layout from "@theme/Layout";
import CodeBlock from "@theme/CodeBlock";

import Map from "@site/src/components/ProjectionsAndThemes";
import Source from "!!raw-loader!@site/src/components/ProjectionsAndThemes";
import styles from "./styles.module.css";

export default function ProjectionsAndThemesExample(): JSX.Element {
  return (
    <Layout title="Projections and themes example">
      <main id="main-content" className={styles.main}>
        <Map />
        <div className={styles.code}>
          <CodeBlock className="language-tsx">{Source}</CodeBlock>
        </div>
      </main>
    </Layout>
  );
}
