---
sidebar_position: 2
---

# Quick start

## Install

In order to install, run the following command:

```bash npm2yarn
npm install react-svg-worldmap --save
```

## Usage

Explore the example folder for a simple case for an end-to-end react app using the react-svg-worldmap.

Here is a simple example:

```tsx
import * as React from "react";
import "./App.css";
import WorldMap, { type Data } from "react-svg-worldmap";

function App() {
  const data: Data = [
    { country: "cn", value: 1389618778 }, // china
    { country: "in", value: 1311559204 }, // india
    { country: "us", value: 331883986 }, // united states
    { country: "id", value: 264935824 }, // indonesia
    { country: "pk", value: 210797836 }, // pakistan
    { country: "br", value: 210301591 }, // brazil
    { country: "ng", value: 208679114 }, // nigeria
    { country: "bd", value: 161062905 }, // bangladesh
    { country: "ru", value: 141944641 }, // russia
    { country: "mx", value: 127318112 }, // mexico
  ];

  return (
    <div className="App">
      <WorldMap
        color="red"
        title="Top 10 Populous Countries"
        valueSuffix="people"
        size="lg"
        data={data}
      />
    </div>
  );
}
```

The only mandatory prop is `data`, which contains an array of country/value objects, with values for countries that you have values for. (Countries without a value will be blank.) The country code is a 2 character string representing the country ([ISO alpha-2](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2)) and `value` is a number or string.

## The 3.x look in one prop

Add `preset="v3"` for the Equal Earth projection, the `atlasLight` theme, a responsive size, and zoom up to 64x with the names of countries, oceans, seas and lakes:

```tsx
<WorldMap data={data} preset="v3" color="red" valueSuffix="people" />
```

For states and provinces too, install the optional regions package and pass its provider:

```bash npm2yarn
npm install react-svg-worldmap-regions
```

```tsx
import { createRegionsDetailProvider } from "react-svg-worldmap-regions";

// Once, outside the component. Each country's regions download the first
// time you zoom in on it.
const regions = createRegionsDetailProvider();

<WorldMap data={data} preset="v3" detailProvider={regions} />;
```

Props you pass override the preset, and a `zoom` object is merged over its zoom options. See [`preset`](./api.md#props).

## Class components

```jsx
import * as React from "react";
import { Component } from "react";
import WorldMap, { type Data } from "react-svg-worldmap";

export default class App extends Component {
  render() {
    // ...
    const data: Data = [
      { country: "cn", value: 1389618778 }, // china
      { country: "in", value: 1311559204 }, // india
    ];
    // ...
    return (
      <div id="root">
        <WorldMap color="green" title="This is My Map" size="lg" data={data} />
      </div>
    );
  }
}
```
