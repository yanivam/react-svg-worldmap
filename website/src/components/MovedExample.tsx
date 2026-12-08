import * as React from "react";
import { useEffect } from "react";
import { useHistory } from "@docusaurus/router";
import useBaseUrl from "@docusaurus/useBaseUrl";
import Layout from "@theme/Layout";

/** The page of an example that was merged into another one: redirects. */
export default function MovedExample({
  to,
  title,
}: {
  readonly to: string;
  readonly title: string;
}): JSX.Element {
  const url = useBaseUrl(to);
  const history = useHistory();
  useEffect(() => history.replace(url), [history, url]);
  return (
    <Layout title={title}>
      <main id="main-content" style={{ padding: "2rem" }}>
        <p>
          This example is now part of <a href={url}>{title}</a>.
        </p>
      </main>
    </Layout>
  );
}
