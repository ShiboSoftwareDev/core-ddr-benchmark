import type {SimpleRouteJson} from "@tscircuit/capacity-autorouter"
import type {FanoutSolverOptions} from "lib/types"

// CPU balls and generated boundary terminals from the iCE/Pi memory fanout, in board-world mm.
const escapes = [
  ["P17","+1V5",14.05,2.95,null,"inner2"],
  ["R17","A15",14.7,2.95,14.745,"bottom"],
  ["R19","DQ7",14.7,4.25,15.595,"bottom"],
  ["N17","A14",13.4,2.95,16.445,"bottom"],
  ["N20","DQ3",13.4,4.9,17.295,"bottom"],
  ["R20","DQS0+",14.7,4.9,16.02,"inner1"],
  ["P20","DQ1",14.05,4.9,16.87,"inner1"],
  ["M19","DQ11",12.75,4.25,17.72,"inner1"],
  ["R18","A12",14.7,3.6,15.595,"inner2"],
  ["R21","DQS0-",14.7,5.55,16.445,"inner2"],
  ["P21","DQ5",14.05,5.55,17.295,"inner2"],
  ["M20","DQM0",12.75,4.9,18.145,"inner2"],
  ["T20","DQ0",15.35,4.9,16.87,"top"],
  ["P19","A10",14.05,4.25,17.72,"top"],
  ["N19","A11",13.4,4.25,18.57,"top"],
] as const

const bounds={minX:3.08,maxX:21.12,minY:-9.97,maxY:8.07}
const obstacles: SimpleRouteJson["obstacles"] = [
  ...escapes.map(([ball,net,x,y])=>({center:{x,y},connectedTo:[ball,net]})),
  ...[2.95,3.6].map(y=>({center:{x:12.1,y},connectedTo:[]})),
].map(pad=>({...pad,type:"rect",shape:"circle",componentId:"U1",width:0.24,height:0.24,layers:["top"]}))

export const input:SimpleRouteJson = {
  bounds, obstacles, layerCount:4, minTraceWidth:0.1, nominalTraceWidth:0.1,
  minViaPadDiameter:0.45, minViaHoleDiameter:0.2, minTraceToPadEdgeClearance:0.1,
  minViaEdgeToPadEdgeClearance:0.1,minViaHoleEdgeToViaHoleEdgeClearance:0.2,
  allowBlindAndBuriedVias:false,
  connections:escapes.map(([ball,name,x,y,exitX,layer])=>({
    name, width:0.1,
    pointsToConnect:[{x,y,layer:"top",pointId:ball,pcb_port_id:ball},...(exitX===null?[]:[{x:exitX,y:8.0699,layer}])],
  })),
}
export const options:FanoutSolverOptions = {
  sharedBoundary:bounds,borderDistribution:"even",compactBusTracks:true,
  maxLayerCombinations:16,allowBlindAndBuriedVias:false,escapeLayers:["top","inner1","inner2","bottom"],
  buses:[{busId:"+1V5",connectionNames:["+1V5"],termination:{type:"plane",layer:"inner2"}}],
  busDirections:{"+1V5":"down"},
}
