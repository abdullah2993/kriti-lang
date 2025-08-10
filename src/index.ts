import { tokenizeKriti } from './lexer';
import { parseKriti } from './parser';
import { CustomFunction, evaluateKriti, RuntimeObject } from './eval';

export { tokenizeKriti as tokenize, parseKriti as parseTokens, evaluateKriti as evaluateAST};

export function evaluate(input: string, variables: RuntimeObject = {}, customFunctions: Map<string, CustomFunction> = new Map()) {
  const tokens = tokenizeKriti(input);
  const ast = parseKriti(tokens);
  return evaluateKriti(ast, variables, customFunctions);
}