import type { TypeQuery } from "../core/definition";
import { EW } from "../core/offsets";
import type { ChanceInput, ProgramNode, TargetRuleBuilder } from "./program";
import { chance as chanceNode, targetAny } from "./program";

const withChance = (rule: TargetRuleBuilder, chanceInput?: ChanceInput): TargetRuleBuilder =>
  chanceInput === undefined ? rule : rule.chance(chanceInput);

const chainWithChance = (nodes: readonly ProgramNode[], chanceInput?: ChanceInput): readonly ProgramNode[] =>
  chanceInput === undefined ? nodes : [chanceNode(chanceInput, nodes)];

const OPEN_EQUATOR = Object.freeze(EW.EQUATOR.filter((index) => index !== 0));

export function diffuseInto(query: TypeQuery = "EMPTY", chanceInput?: ChanceInput): ProgramNode {
  return withChance(targetAny(EW.ADJACENT4WAY).is(query), chanceInput).swap();
}

export function diffuse8Into(query: TypeQuery = "EMPTY", chanceInput?: ChanceInput): ProgramNode {
  return withChance(targetAny(EW.ADJACENT8WAY).is(query), chanceInput).swap();
}

export function fallInto(query: TypeQuery = "EMPTY", chanceInput?: ChanceInput): readonly ProgramNode[] {
  return chainWithChance([
    targetAny(EW.S).is(query).swap(),
    targetAny(EW.S_DIAGONALS).is(query).swap(),
  ], chanceInput);
}

export function flowInto(query: TypeQuery = "EMPTY", chanceInput?: ChanceInput): readonly ProgramNode[] {
  return chainWithChance([
    targetAny(EW.S).is(query).swap(),
    targetAny(OPEN_EQUATOR).is(query).swap(),
  ], chanceInput);
}

export function riseInto(query: TypeQuery = "EMPTY", chanceInput?: ChanceInput): readonly ProgramNode[] {
  return chainWithChance([
    targetAny(EW.N).is(query).swap(),
    targetAny(OPEN_EQUATOR).is(query).swap(),
  ], chanceInput);
}

export function sinkInto(query: TypeQuery = "WATER", chanceInput?: ChanceInput): ProgramNode {
  return withChance(targetAny(EW.S_TRIAD).is(query), chanceInput).swap();
}

export function floatInto(query: TypeQuery = "WATER", chanceInput?: ChanceInput): ProgramNode {
  return withChance(targetAny(EW.N_TRIAD).is(query), chanceInput).swap();
}
