const Module = require("module")
const path = require("path")

const root = path.resolve(__dirname, "..")
const mapped = {
  "@jscad/modeling": path.join(root, "packages/modeling"),
  "@jscad/array-utils": path.join(root, "packages/utils/array-utils"),
  "@jscad/io-utils": path.join(root, "packages/io/io-utils"),
  "saxes": path.join(root, "script/node_modules/saxes")
}
const resolveFilename = Module._resolveFilename
Module._resolveFilename = function (request, parent, isMain, options) {
  if (Object.prototype.hasOwnProperty.call(mapped, request)) {
    return resolveFilename.call(this, mapped[request], parent, isMain, options)
  }
  return resolveFilename.call(this, request, parent, isMain, options)
}

const deserialize = require("../packages/io/svg-deserializer").deserialize
const modeling = require("../packages/modeling")
const area = modeling.measurements.measureArea
const box = modeling.measurements.measureBoundingBox

const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="10">${inner}</svg>`
const rect = '<rect x="0" y="0" width="10" height="10"/>'

const cases = [
  ["红块", svg('<rect x="0" y="0" width="10" height="10" fill="#ff0000"/>')],
  ["蓝写", svg('<rect x="0" y="0" width="10" height="10" style="fill:#0000ff"/>')],
  ["属性压", svg('<rect x="0" y="0" width="10" height="10" fill="#ff0000" style="fill:#0000ff"/>')],
  ["组", svg('<g fill="#00ff00"><rect x="0" y="0" width="10" height="10"/></g>')],
  ["类", svg('<style>.ink { fill: #00ff00 }</style><rect class="ink" x="0" y="0" width="10" height="10"/>')],
  ["自带", svg('<style>.ink { fill: #00ff00 }</style><rect class="ink" x="0" y="0" width="10" height="10" fill="#ff0000"/>')],
  ["后来", svg('<style>.ink { fill: #00ff00 } .ink { fill: #0000ff }</style><rect class="ink" x="0" y="0" width="10" height="10"/>')],
  ["注释", svg('<style>/* .ink { fill: #ff0000 } */ .ink { fill: #00ff00 }</style><rect class="ink" x="0" y="0" width="10" height="10"/>')],
  ["框内", svg('<style>.frame rect { fill: #ffff00 }</style><g class="frame"><rect x="0" y="0" width="10" height="10"/></g>')],
  ["框外", svg('<style>.frame rect { fill: #ffff00 }</style><rect x="0" y="0" width="10" height="10"/>')],
  ["组类", svg('<style>.wash { fill: #00ffff }</style><g class="wash"><rect x="0" y="0" width="10" height="10"/></g>')]
]

for (const [name, src] of cases) {
  const list = [].concat(deserialize({ output: "geometry", target: "geom2" }, src)).flat().filter((g) => g)
  if (!list.length) {
    console.log(name, "空")
    continue
  }
  for (const geometry of list) {
    const color = geometry.color ? JSON.stringify(geometry.color) : "无"
    console.log(name, color, area(geometry), JSON.stringify(box(geometry)))
  }
}
