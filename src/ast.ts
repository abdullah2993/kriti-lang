import { Position } from "./lexer";

// AST Node Base Interface
export interface ASTNode {
  type: string;
  start: Position;
  end: Position;
}

// AST Node Types
export interface LiteralNode extends ASTNode {
  type: 'Literal';
  valueType: 'string' | 'number' | 'integer' | 'boolean' | 'null';
  value: string | number | boolean | null;
}

export interface IdentifierNode extends ASTNode {
  type: 'Identifier';
  name: string;
}

export interface VariableNode extends ASTNode {
  type: 'Variable';
  name: string;
}

export interface BinaryExpressionNode extends ASTNode {
  type: 'BinaryExpression';
  operator: '==' | '!=' | '>' | '<' | '>=' | '<=' | '&&' | '||' | 'in' | '??';
  left: ExpressionNode;
  right: ExpressionNode;
}

export interface UnaryExpressionNode extends ASTNode {
  type: 'UnaryExpression';
  operator: 'not';
  operand: ExpressionNode;
}

export interface FieldAccessNode extends ASTNode {
  type: 'FieldAccess';
  object: ExpressionNode;
  field: string | ExpressionNode;
  computed: boolean; // true for obj[expr], false for obj.field
  optional: boolean;  // true for obj?.field
}

export interface OptionalChainNode extends ASTNode {
  type: 'OptionalChain';
  object: ExpressionNode;
  chain: Array<{
    type: 'field' | 'computed';
    value: string | ExpressionNode;
  }>;
}

export interface FunctionCallNode extends ASTNode {
  type: 'FunctionCall';
  name: string;
  argument: ExpressionNode;
}

export interface ArrayNode extends ASTNode {
  type: 'Array';
  elements: ExpressionNode[];
}

export interface ObjectNode extends ASTNode {
  type: 'Object';
  properties: Array<{
    key: ExpressionNode;
    value: ExpressionNode;
  }>;
}

export interface StringTemplateNode extends ASTNode {
  type: 'StringTemplate';
  parts: Array<LiteralNode | ExpressionNode>;
}

export interface ConditionalNode extends ASTNode {
  type: 'Conditional';
  condition: ExpressionNode;
  thenExpression: ExpressionNode;
  elifs: Array<{
    condition: ExpressionNode;
    expression: ExpressionNode;
  }>;
  elseExpression: ExpressionNode;
}

export interface RangeNode extends ASTNode {
  type: 'Range';
  index: string | null;
  variable: string;
  iterable: ExpressionNode;
  body: ExpressionNode;
}

export interface TemplateExpressionNode extends ASTNode {
  type: 'TemplateExpression';
  expression: ExpressionNode;
}

export type ExpressionNode = 
  | LiteralNode
  | IdentifierNode
  | VariableNode
  | BinaryExpressionNode
  | UnaryExpressionNode
  | FieldAccessNode
  | OptionalChainNode
  | FunctionCallNode
  | ArrayNode
  | ObjectNode
  | StringTemplateNode
  | ConditionalNode
  | RangeNode
  | TemplateExpressionNode;