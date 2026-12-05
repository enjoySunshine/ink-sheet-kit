// Minimal CSS style sheet support for SVG presentation values.
//
// Only the values needed by the deserializer are tracked: selectors
// (type, class, id and descendant combinators) and the "fill" declaration.
// Later rules win over earlier rules with the same specificity, and comments
// are ignored.

let styleRules = []
let currentElement = null
let elementStack = []

const resetStyleSheet = () => {
  styleRules = []
  currentElement = null
  elementStack = []
}

const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '')

const parseSelector = (text) => {
  // selectors outside of the supported subset are ignored
  if (/[:[\]>+~]/.test(text)) return null
  const compounds = []
  const parts = text.trim().split(/\s+/)
  for (const part of parts) {
    const compound = { tag: null, id: null, classes: [] }
    const tokens = part.match(/[.#]?[\w*-]+/g)
    if (!tokens || tokens.length === 0) return null
    for (const token of tokens) {
      if (token[0] === '.') {
        compound.classes.push(token.slice(1))
      } else if (token[0] === '#') {
        compound.id = token.slice(1)
      } else if (token === '*') {
        compound.tag = null
      } else if (/^\w[\w-]*$/.test(token)) {
        compound.tag = token
      } else {
        return null
      }
    }
    compounds.push(compound)
  }
  const last = compounds[compounds.length - 1]
  const specificity = [
    compounds.reduce((sum, compound) => sum + (compound.id ? 1 : 0), 0),
    compounds.reduce((sum, compound) => sum + compound.classes.length, 0),
    compounds.reduce((sum, compound) => sum + (compound.tag ? 1 : 0), 0)
  ]
  if (!last) return null
  return { compounds, specificity }
}

const compareSpecificity = (a, b) => {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] - b[i]
  }
  return 0
}

const parseDeclarations = (text) => {
  const declarations = {}
  text.split(';').forEach((declaration) => {
    const colon = declaration.indexOf(':')
    if (colon < 0) return
    const name = declaration.slice(0, colon).trim().toLowerCase()
    const value = declaration.slice(colon + 1).replace(/!important/ig, '').trim()
    if (name === 'fill') declarations.fill = value
  })
  return declarations
}

const addStyleSheet = (css) => {
  css = stripComments(css)
  css = css.replace(/<!\[CDATA\[/g, '').replace(/\]\]>/g, '')
  const ruleExp = /([^{}]+)\{([^{}]*)\}/g
  let match = ruleExp.exec(css)
  while (match !== null) {
    const selectorText = match[1].trim()
    const declarations = parseDeclarations(match[2])
    if (declarations.fill !== undefined && declarations.fill !== '') {
      const selectors = selectorText.split(',').map((text) => parseSelector(text.trim())).filter((selector) => selector !== null)
      if (selectors.length > 0) {
        styleRules.push({ selectors, fill: declarations.fill, order: styleRules.length })
      }
    }
    match = ruleExp.exec(css)
  }
}

const attributesClassList = (attributes) => {
  const value = attributes && attributes.class
  return value ? value.trim().split(/\s+/).filter((name) => name.length > 0) : []
}

const matchCompound = (compound, element) => {
  const name = element.name.toLowerCase()
  if (compound.tag !== null && compound.tag.toLowerCase() !== name) return false
  if (compound.id !== null && (element.attributes === undefined || element.attributes.id !== compound.id)) return false
  const classes = attributesClassList(element.attributes)
  return compound.classes.every((className) => classes.indexOf(className) >= 0)
}

const matchesSelector = (selector, element, ancestors) => {
  const compounds = selector.compounds
  if (!matchCompound(compounds[compounds.length - 1], element)) return false
  let position = ancestors.length - 1
  for (let i = compounds.length - 2; i >= 0; i--) {
    let found = -1
    for (let j = position; j >= 0; j--) {
      if (matchCompound(compounds[i], ancestors[j])) {
        found = j
        break
      }
    }
    if (found < 0) return false
    position = found - 1
  }
  return true
}

const beginElement = (name, attributes) => {
  currentElement = { name, attributes }
}

const pushElement = () => {
  if (currentElement !== null) {
    elementStack.push(currentElement)
    currentElement = null
  }
}

const popElement = () => {
  elementStack.pop()
}

// Return the fill value declared by the style sheet for the current element,
// or undefined when no matching rule declares a fill.
const styleFillValue = () => {
  if (currentElement === null) return undefined
  let winner = null
  styleRules.forEach((rule) => {
    let matchedSpecificity = null
    rule.selectors.forEach((selector) => {
      if (matchesSelector(selector, currentElement, elementStack)) {
        if (matchedSpecificity === null || compareSpecificity(selector.specificity, matchedSpecificity) > 0) {
          matchedSpecificity = selector.specificity
        }
      }
    })
    if (matchedSpecificity === null) return
    if (winner === null) {
      winner = { specificity: matchedSpecificity, order: rule.order, fill: rule.fill }
      return
    }
    const comparison = compareSpecificity(matchedSpecificity, winner.specificity)
    if (comparison > 0 || (comparison === 0 && rule.order >= winner.order)) {
      winner = { specificity: matchedSpecificity, order: rule.order, fill: rule.fill }
    }
  })
  return winner === null ? undefined : winner.fill
}

module.exports = {
  resetStyleSheet,
  addStyleSheet,
  beginElement,
  pushElement,
  popElement,
  styleFillValue
}
