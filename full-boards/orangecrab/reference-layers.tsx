import OrangeCrab from "./board"

// On r0.2.1 the other three layers carry ground or supply pours.
export default function OrangeCrabReferenceLayers() {
  return <OrangeCrab ddrSignalLayers={["top", "inner2", "bottom"]} />
}
