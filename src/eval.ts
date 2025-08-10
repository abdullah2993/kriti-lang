// Kriti Template Language Interpreter/Evaluator

import { ExpressionNode, LiteralNode, VariableNode, BinaryExpressionNode, UnaryExpressionNode, FieldAccessNode, OptionalChainNode, FunctionCallNode, ArrayNode, ObjectNode, StringTemplateNode, ConditionalNode, RangeNode } from './ast';
import { Position } from './lexer';

// Runtime value types
export type RuntimeValue = 
  | string 
  | number 
  | boolean 
  | null 
  | RuntimeValue[] 
  | RuntimeObject
  | undefined;

export interface RuntimeObject {
  [key: string]: RuntimeValue;
}

// Context for variable resolution
export interface EvaluationContext {
  variables: Map<string, RuntimeValue>;
  functions: Map<string, CustomFunction>;
  parent?: EvaluationContext;
}

// Custom function type
export type CustomFunction = (arg: RuntimeValue, context: EvaluationContext) => RuntimeValue;

// Runtime errors
export class RuntimeError extends Error {
  constructor(
    message: string,
    public position?: Position,
    public node?: ExpressionNode
  ) {
    super(position ? 
      `Runtime error at line ${position.line}, column ${position.column}: ${message}` :
      `Runtime error: ${message}`
    );
    this.name = 'RuntimeError';
  }
}

// Built-in functions
export class BuiltinFunctions {
  static createDefaultFunctions(): Map<string, CustomFunction> {
    const functions = new Map<string, CustomFunction>();

    // Logical not function
    functions.set('not', (value: RuntimeValue) => {
      if (typeof value === 'boolean') {
        return !value;
      }
      throw new RuntimeError(`Cannot apply 'not' to non-boolean value: ${typeof value}`);
    });

    // Empty function - checks if value is "empty"
    functions.set('empty', (value: RuntimeValue) => {
      if (value === null || value === undefined) return true;
      if (typeof value === 'string') return value.trim() === '';
      if (typeof value === 'number') return value === 0;
      if (Array.isArray(value)) return value.length === 0;
      if (typeof value === 'object') return Object.keys(value).length === 0;
      return false;
    });

    // Length/size function
    functions.set('length', (value: RuntimeValue) => {
      if (typeof value === 'string') return value.length;
      if (Array.isArray(value)) return value.length;
      if (value && typeof value === 'object') return Object.keys(value).length;
      if (typeof value === 'number') return value;
      throw new RuntimeError(`Cannot get length of: ${typeof value}`);
    });

    functions.set('size', functions.get('length')!); // Alias for length

    // String manipulation functions
    functions.set('toUpper', (value: RuntimeValue) => {
      if (typeof value === 'string') return value.toUpperCase();
      throw new RuntimeError(`Cannot convert non-string to uppercase: ${typeof value}`);
    });

    functions.set('toLower', (value: RuntimeValue) => {
      if (typeof value === 'string') return value.toLowerCase();
      throw new RuntimeError(`Cannot convert non-string to lowercase: ${typeof value}`);
    });

    functions.set('toCaseFold', (value: RuntimeValue) => {
      if (typeof value === 'string') return value.toLowerCase(); // Simplified case folding
      throw new RuntimeError(`Cannot case fold non-string: ${typeof value}`);
    });

    functions.set('toTitle', (value: RuntimeValue) => {
      if (typeof value === 'string') {
        return value.replace(/\b\w+/g, word => 
          word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
        );
      }
      throw new RuntimeError(`Cannot convert non-string to title case: ${typeof value}`);
    });

    // Array functions
    functions.set('head', (value: RuntimeValue) => {
      if (Array.isArray(value)) {
        if (value.length === 0) throw new RuntimeError('Cannot get head of empty array');
        return value[0];
      }
      if (typeof value === 'string') {
        if (value.length === 0) throw new RuntimeError('Cannot get head of empty string');
        return value.charAt(0);
      }
      throw new RuntimeError(`Cannot get head of: ${typeof value}`);
    });

    functions.set('tail', (value: RuntimeValue) => {
      if (Array.isArray(value)) {
        return value.slice(1);
      }
      if (typeof value === 'string') {
        return value.slice(1);
      }
      throw new RuntimeError(`Cannot get tail of: ${typeof value}`);
    });

    functions.set('inverse', (value: RuntimeValue) => {
      if (Array.isArray(value)) return [...value].reverse();
      if (typeof value === 'string') return value.split('').reverse().join('');
      if (typeof value === 'number') return 1 / value;
      if (typeof value === 'boolean') return !value;
      if (value === null) return null;
      if (typeof value === 'object') return value; // Objects returned as-is
      throw new RuntimeError(`Cannot get inverse of: ${typeof value}`);
    });

    functions.set('concat', (value: RuntimeValue) => {
      if (Array.isArray(value)) {
        // Check if all items are objects - if so, merge them
        if (value.every(item => item && typeof item === 'object' && !Array.isArray(item))) {
          const result: RuntimeObject = {};
          for (const item of value) {
            Object.assign(result, item);
          }
          return result;
        }
        
        // Check if all items are strings - if so, concatenate them
        if (value.every(item => typeof item === 'string')) {
          return value.join('');
        }
        
        // Otherwise, concatenate arrays
        const result: RuntimeValue[] = [];
        for (const item of value) {
          if (Array.isArray(item)) {
            result.push(...item);
          } else {
            result.push(item);
          }
        }
        return result;
      }
      throw new RuntimeError(`Cannot concat non-array: ${typeof value}`);
    });

    // Object functions
    functions.set('toPairs', (value: RuntimeValue) => {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        return Object.entries(value).map(([k, v]) => [k, v]);
      }
      throw new RuntimeError(`Cannot convert non-object to pairs: ${typeof value}`);
    });

    functions.set('fromPairs', (value: RuntimeValue) => {
      if (Array.isArray(value)) {
        const result: RuntimeObject = {};
        for (const pair of value) {
          if (Array.isArray(pair) && pair.length === 2) {
            const [key, val] = pair;
            if (typeof key === 'string') {
              result[key] = val;
            } else {
              throw new RuntimeError('Object keys must be strings');
            }
          } else {
            throw new RuntimeError('fromPairs requires array of [key, value] pairs');
          }
        }
        return result;
      }
      throw new RuntimeError(`Cannot convert non-array to object: ${typeof value}`);
    });

    functions.set('removeNulls', (value: RuntimeValue) => {
      if (Array.isArray(value)) {
        return value.filter(item => item !== null);
      }
      throw new RuntimeError(`Cannot remove nulls from non-array: ${typeof value}`);
    });

    functions.set('escapeUri', (value: RuntimeValue) => {
      if (typeof value === 'string') {
        return encodeURIComponent(value);
      }
      throw new RuntimeError(`Cannot escape non-string URI: ${typeof value}`);
    });

    return functions;
  }
}

// Main interpreter class
export class KritiInterpreter {
  private context: EvaluationContext;

  constructor(
    variables: RuntimeObject = {},
    customFunctions: Map<string, CustomFunction> = new Map()
  ) {
    const builtinFunctions = BuiltinFunctions.createDefaultFunctions();
    
    // Merge custom functions with built-ins (custom functions override built-ins)
    const allFunctions = new Map([...builtinFunctions, ...customFunctions]);

    this.context = {
      variables: new Map(Object.entries(variables)),
      functions: allFunctions
    };
  }

  public evaluate(node: ExpressionNode): RuntimeValue {
    try {
      return this.evaluateNode(node, this.context);
    } catch (error) {
      if (error instanceof RuntimeError) {
        throw error;
      }
      throw new RuntimeError(`Unexpected error during evaluation: ${error}`, node.start, node);
    }
  }

  private evaluateNode(node: ExpressionNode, context: EvaluationContext): RuntimeValue {
    switch (node.type) {
      case 'Literal':
        return this.evaluateLiteral(node);

      case 'Variable':
        return this.evaluateVariable(node, context);

      case 'BinaryExpression':
        return this.evaluateBinaryExpression(node, context);

      case 'UnaryExpression':
        return this.evaluateUnaryExpression(node, context);

      case 'FieldAccess':
        return this.evaluateFieldAccess(node, context);

      case 'OptionalChain':
        return this.evaluateOptionalChain(node, context);

      case 'FunctionCall':
        return this.evaluateFunctionCall(node, context);

      case 'Array':
        return this.evaluateArray(node, context);

      case 'Object':
        return this.evaluateObject(node, context);

      case 'StringTemplate':
        return this.evaluateStringTemplate(node, context);

      case 'Conditional':
        return this.evaluateConditional(node, context);

      case 'Range':
        return this.evaluateRange(node, context);

      case 'TemplateExpression':
        return this.evaluateNode(node.expression, context);

      default:
        throw new RuntimeError(`Unknown node type: ${(node as any).type}`, node.start, node);
    }
  }

  private evaluateLiteral(node: LiteralNode): RuntimeValue {
    return node.value;
  }

  private evaluateVariable(node: VariableNode, context: EvaluationContext): RuntimeValue {
    let currentContext: EvaluationContext | undefined = context;
    
    while (currentContext) {
      if (currentContext.variables.has(node.name)) {
        return currentContext.variables.get(node.name)!;
      }
      currentContext = currentContext.parent;
    }
    
    throw new RuntimeError(`Variable '${node.name}' not found in scope`, node.start, node);
  }

  private evaluateBinaryExpression(node: BinaryExpressionNode, context: EvaluationContext): RuntimeValue {
    const left = this.evaluateNode(node.left, context);
    const right = this.evaluateNode(node.right, context);

    switch (node.operator) {
      case '==':
        return this.deepEqual(left, right);

      case '!=':
        return !this.deepEqual(left, right);

      case '>':
        return this.compare(left, right, node) > 0;

      case '<':
        return this.compare(left, right, node) < 0;

      case '>=':
        return this.compare(left, right, node) >= 0;

      case '<=':
        return this.compare(left, right, node) <= 0;

      case '&&':
        return this.isTruthy(left) && this.isTruthy(right);

      case '||':
        return this.isTruthy(left) || this.isTruthy(right);

      case 'in':
        return this.evaluateInOperator(left, right, node);

      case '??':
        return left !== null && left !== undefined ? left : right;

      default:
        throw new RuntimeError(`Unknown binary operator: ${node.operator}`, node.start, node);
    }
  }

  private evaluateUnaryExpression(node: UnaryExpressionNode, context: EvaluationContext): RuntimeValue {
    const operand = this.evaluateNode(node.operand, context);

    switch (node.operator) {
      case 'not':
        return !this.isTruthy(operand);

      default:
        throw new RuntimeError(`Unknown unary operator: ${node.operator}`, node.start, node);
    }
  }

  private evaluateFieldAccess(node: FieldAccessNode, context: EvaluationContext): RuntimeValue {
    const object = this.evaluateNode(node.object, context);

    if (object === null || object === undefined) {
      throw new RuntimeError('Cannot access property of null or undefined', node.start, node);
    }

    let key: string | number;
    if (typeof node.field === 'string') {
      key = node.field;
    } else {
      const fieldValue = this.evaluateNode(node.field, context);
      if (typeof fieldValue === 'string' || typeof fieldValue === 'number') {
        key = fieldValue;
      } else {
        throw new RuntimeError(`Field access key must be string or number, got: ${typeof fieldValue}`, node.start, node);
      }
    }

    if (Array.isArray(object)) {
      if (typeof key === 'number') {
        if (key < 0 || key >= object.length || !Number.isInteger(key)) {
          throw new RuntimeError(`Array index out of bounds: ${key}`, node.start, node);
        }
        return object[key];
      } else if (key === 'length') {
        return object.length;
      } else {
        throw new RuntimeError(`Invalid array property: ${key}`, node.start, node);
      }
    }

    if (typeof object === 'object') {
      const result = (object as RuntimeObject)[key.toString()];
      if (result === undefined) {
        throw new RuntimeError(`Property '${key}' not found on object`, node.start, node);
      }
      return result;
    }

    throw new RuntimeError(`Cannot access property of ${typeof object}`, node.start, node);
  }

  private evaluateOptionalChain(node: OptionalChainNode, context: EvaluationContext): RuntimeValue {
    let current: RuntimeValue;
    
    try {
      current = this.evaluateNode(node.object, context);
    } catch (error) {
      // If the base object evaluation fails (e.g., variable not found), return null for optional access
      if (error instanceof RuntimeError) {
        return null;
      }
      throw error;
    }

    for (const link of node.chain) {
      if (current === null || current === undefined) {
        return null;
      }

      try {
        if (link.type === 'field') {
          if (typeof current === 'object' && !Array.isArray(current)) {
            current = (current as RuntimeObject)[link.value as string];
          } else {
            return null;
          }
        } else { // computed
          const key = typeof link.value === 'string' ? 
            link.value : 
            this.evaluateNode(link.value as ExpressionNode, context);

          if (Array.isArray(current)) {
            if (typeof key === 'number' && Number.isInteger(key) && key >= 0 && key < current.length) {
              current = current[key];
            } else {
              return null;
            }
          } else if (typeof current === 'object') {
            current = (current as RuntimeObject)[key!.toString()];
          } else {
            return null;
          }
        }
      } catch {
        return null;
      }
    }

    return current === undefined ? null : current;
  }

  private evaluateFunctionCall(node: FunctionCallNode, context: EvaluationContext): RuntimeValue {
    const func = context.functions.get(node.name);
    if (!func) {
      throw new RuntimeError(`Function '${node.name}' not found`, node.start, node);
    }

    const argument = this.evaluateNode(node.argument, context);
    
    try {
      return func(argument, context);
    } catch (error) {
      if (error instanceof RuntimeError) {
        throw error;
      }
      throw new RuntimeError(`Error in function '${node.name}': ${error}`, node.start, node);
    }
  }

  private evaluateArray(node: ArrayNode, context: EvaluationContext): RuntimeValue {
    return node.elements.map(element => this.evaluateNode(element, context));
  }

  private evaluateObject(node: ObjectNode, context: EvaluationContext): RuntimeValue {
    const result: RuntimeObject = {};

    for (const prop of node.properties) {
      const key = this.evaluateNode(prop.key, context);
      if (typeof key !== 'string') {
        throw new RuntimeError(`Object key must be string, got: ${typeof key}`, node.start, node);
      }

      const value = this.evaluateNode(prop.value, context);
      result[key] = value;
    }

    return result;
  }

  private evaluateStringTemplate(node: StringTemplateNode, context: EvaluationContext): RuntimeValue {
    let result = '';

    for (const part of node.parts) {
      if (part.type === 'Literal') {
        result += (part as LiteralNode).value;
      } else {
        const value = this.evaluateNode(part, context);
        result += this.valueToString(value);
      }
    }

    return result;
  }

  private evaluateConditional(node: ConditionalNode, context: EvaluationContext): RuntimeValue {
    const condition = this.evaluateNode(node.condition, context);
    
    if (this.isTruthy(condition)) {
      return this.evaluateNode(node.thenExpression, context);
    }

    for (const elif of node.elifs) {
      const elifCondition = this.evaluateNode(elif.condition, context);
      if (this.isTruthy(elifCondition)) {
        return this.evaluateNode(elif.expression, context);
      }
    }

    return this.evaluateNode(node.elseExpression, context);
  }

  private evaluateRange(node: RangeNode, context: EvaluationContext): RuntimeValue {
    const iterable = this.evaluateNode(node.iterable, context);

    if (!Array.isArray(iterable)) {
      throw new RuntimeError(`Range requires array, got: ${typeof iterable}`, node.start, node);
    }

    const results: RuntimeValue[] = [];

    for (let i = 0; i < iterable.length; i++) {
      const item = iterable[i];
      
      // Create new context for the loop
      const loopContext: EvaluationContext = {
        variables: new Map(context.variables),
        functions: context.functions,
        parent: context
      };

      // Set loop variables
      loopContext.variables.set(node.variable, item);
      if (node.index) {
        loopContext.variables.set(node.index, i);
      }

      const result = this.evaluateNode(node.body, loopContext);
      results.push(result);
    }

    return results;
  }

  // Helper methods
  private deepEqual(a: RuntimeValue, b: RuntimeValue): boolean {
    if (a === b) return true;
    if (a === null || b === null) return a === b;
    if (a === undefined || b === undefined) return a === b;
    
    if (typeof a !== typeof b) return false;

    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length) return false;
      return a.every((item, index) => this.deepEqual(item, b[index]));
    }

    if (typeof a === 'object' && typeof b === 'object') {
      const aObj = a as RuntimeObject;
      const bObj = b as RuntimeObject;
      const aKeys = Object.keys(aObj);
      const bKeys = Object.keys(bObj);
      
      if (aKeys.length !== bKeys.length) return false;
      return aKeys.every(key => this.deepEqual(aObj[key], bObj[key]));
    }

    return false;
  }

  private compare(a: RuntimeValue, b: RuntimeValue, node: BinaryExpressionNode): number {
    if (typeof a === 'number' && typeof b === 'number') {
      return a - b;
    }

    if (typeof a === 'string' && typeof b === 'string') {
      return a.localeCompare(b);
    }

    throw new RuntimeError(`Cannot compare ${typeof a} and ${typeof b}`, node.start, node);
  }

  private evaluateInOperator(left: RuntimeValue, right: RuntimeValue, node: BinaryExpressionNode): boolean {
    if (Array.isArray(right)) {
      return right.some(item => this.deepEqual(left, item));
    }

    if (typeof right === 'object' && right !== null) {
      if (typeof left === 'string') {
        return left in (right as RuntimeObject);
      }
    }

    throw new RuntimeError(`'in' operator requires array or object on right side, got: ${typeof right}`, node.start, node);
  }

  private isTruthy(value: RuntimeValue): boolean {
    if (value === null || value === undefined) return false;
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0;
    if (typeof value === 'string') return value.length > 0;
    if (Array.isArray(value)) return value.length > 0;
    if (typeof value === 'object') return Object.keys(value).length > 0;
    return true;
  }

  private valueToString(value: RuntimeValue): string {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    if (Array.isArray(value) || typeof value === 'object') {
      return JSON.stringify(value);
    }
    return String(value);
  }
}

// Utility functions
export function evaluateKriti(
  node: ExpressionNode, 
  variables: RuntimeObject = {}, 
  customFunctions?: Map<string, CustomFunction>
): RuntimeValue {
  const interpreter = new KritiInterpreter(variables, customFunctions);
  return interpreter.evaluate(node);
}
