// Kriti AST Node Types and Pratt Parser

import { ASTNode, ExpressionNode, BinaryExpressionNode, FieldAccessNode, LiteralNode, OptionalChainNode,
   FunctionCallNode, UnaryExpressionNode, VariableNode, ArrayNode, ObjectNode, StringTemplateNode, 
   TemplateExpressionNode, RangeNode, ConditionalNode } from './ast';
import { Token, TokenType, Position } from './lexer';

// Precedence levels for Pratt parser
export enum Precedence {
  LOWEST = 0,
  LOGICAL_OR = 10,    // ||
  LOGICAL_AND = 20,   // &&
  IN = 30,            // in
  EQUALITY = 40,      // ==, !=
  RELATIONAL = 50,    // >, <, >=, <=
  DEFAULTING = 60,    // ??
  UNARY = 70,         // not
  ACCESS = 80,        // ., [], ?
  PRIMARY = 90        // literals, variables, function calls
}

// Parser Error Types
export class ParseError extends Error {
  constructor(
    message: string,
    public position: Position,
    public token?: Token
  ) {
    super(`Parse error at line ${position.line}, column ${position.column}: ${message}`);
    this.name = 'ParseError';
  }
}

// Pratt parsing function types
type PrefixParseFn = () => ExpressionNode;
type InfixParseFn = (left: ExpressionNode) => ExpressionNode;

// Parser Class using Pratt parsing technique
export class KritiParser {
  private tokens: Token[];
  private position: number = 0;
  private current: Token;
  
  // Pratt parser function tables
  private prefixParseFns: Map<TokenType, PrefixParseFn> = new Map();
  private infixParseFns: Map<TokenType, InfixParseFn> = new Map();
  private precedences: Map<TokenType, Precedence> = new Map();

  constructor(tokens: Token[]) {
    this.tokens = tokens;
    this.current = this.tokens[0] || this.createEOFToken();
    this.initializeParseFunctions();
    this.initializePrecedences();
  }

  private createEOFToken(): Token {
    return {
      type: TokenType.EOF,
      value: '',
      start: { line: 1, column: 1, offset: 0 },
      end: { line: 1, column: 1, offset: 0 }
    };
  }

  // Initialize precedence table
  private initializePrecedences(): void {
    this.precedences.set(TokenType.OR, Precedence.LOGICAL_OR);
    this.precedences.set(TokenType.AND, Precedence.LOGICAL_AND);
    this.precedences.set(TokenType.IN, Precedence.IN);
    this.precedences.set(TokenType.EQ, Precedence.EQUALITY);
    this.precedences.set(TokenType.NE, Precedence.EQUALITY);
    this.precedences.set(TokenType.GT, Precedence.RELATIONAL);
    this.precedences.set(TokenType.LT, Precedence.RELATIONAL);
    this.precedences.set(TokenType.GTE, Precedence.RELATIONAL);
    this.precedences.set(TokenType.LTE, Precedence.RELATIONAL);
    this.precedences.set(TokenType.DEFAULT, Precedence.DEFAULTING);
    this.precedences.set(TokenType.DOT, Precedence.ACCESS);
    this.precedences.set(TokenType.LBRACKET, Precedence.ACCESS);
    this.precedences.set(TokenType.QUESTION, Precedence.ACCESS);
  }

  // Initialize prefix and infix parsing functions
  private initializeParseFunctions(): void {
    // Prefix parsers (nud - null denotation)
    this.prefixParseFns.set(TokenType.IDENTIFIER, this.parseIdentifierOrFunctionCall.bind(this));
    this.prefixParseFns.set(TokenType.STRING_LITERAL, this.parseStringLiteral.bind(this));
    this.prefixParseFns.set(TokenType.NUMBER, this.parseNumber.bind(this));
    this.prefixParseFns.set(TokenType.INTEGER, this.parseInteger.bind(this));
    this.prefixParseFns.set(TokenType.TRUE, this.parseBoolean.bind(this));
    this.prefixParseFns.set(TokenType.FALSE, this.parseBoolean.bind(this));
    this.prefixParseFns.set(TokenType.NULL, this.parseNull.bind(this));
    this.prefixParseFns.set(TokenType.LBRACKET, this.parseArray.bind(this));
    this.prefixParseFns.set(TokenType.LBRACE, this.parseObject.bind(this));
    this.prefixParseFns.set(TokenType.DQUOTE, this.parseStringTemplate.bind(this));
    this.prefixParseFns.set(TokenType.TEMPLATE_START, this.parseTemplateExpression.bind(this));
    this.prefixParseFns.set(TokenType.NOT, this.parseUnaryExpression.bind(this));
    this.prefixParseFns.set(TokenType.LPAREN, this.parseGroupedExpression.bind(this));

    // Infix parsers (led - left denotation)
    this.infixParseFns.set(TokenType.OR, this.parseBinaryExpression.bind(this));
    this.infixParseFns.set(TokenType.AND, this.parseBinaryExpression.bind(this));
    this.infixParseFns.set(TokenType.IN, this.parseBinaryExpression.bind(this));
    this.infixParseFns.set(TokenType.EQ, this.parseBinaryExpression.bind(this));
    this.infixParseFns.set(TokenType.NE, this.parseBinaryExpression.bind(this));
    this.infixParseFns.set(TokenType.GT, this.parseBinaryExpression.bind(this));
    this.infixParseFns.set(TokenType.LT, this.parseBinaryExpression.bind(this));
    this.infixParseFns.set(TokenType.GTE, this.parseBinaryExpression.bind(this));
    this.infixParseFns.set(TokenType.LTE, this.parseBinaryExpression.bind(this));
    this.infixParseFns.set(TokenType.DEFAULT, this.parseBinaryExpression.bind(this));
    this.infixParseFns.set(TokenType.DOT, this.parseFieldAccess.bind(this));
    this.infixParseFns.set(TokenType.LBRACKET, this.parseComputedAccess.bind(this));
    this.infixParseFns.set(TokenType.QUESTION, this.parseOptionalChain.bind(this));
  }

  // Get precedence for current token
  private currentPrecedence(): Precedence {
    return this.precedences.get(this.current.type) || Precedence.LOWEST;
  }

  // Check if a token type should terminate expression parsing
  private isTerminatingToken(tokenType: TokenType): boolean {
    return [
      TokenType.EOF,
      TokenType.TEMPLATE_END,
      TokenType.RPAREN,
      TokenType.RBRACKET,
      TokenType.RBRACE,
      TokenType.COMMA,
      TokenType.COLON,
      TokenType.DQUOTE,
      TokenType.SQUOTE,
      TokenType.ASSIGN,  // :=
      TokenType.IF,
      TokenType.ELIF,
      TokenType.ELSE,
      TokenType.END,
      TokenType.RANGE
    ].includes(tokenType);
  }

  private advance(): Token {
    const previous = this.current;
    if (this.position < this.tokens.length - 1) {
      this.position++;
      this.current = this.tokens[this.position]!;
    }
    return previous;
  }

  private peek(offset: number = 1): Token {
    const pos = this.position + offset;
    return pos < this.tokens.length ? this.tokens[pos]! : this.createEOFToken();
  }

  private match(...types: TokenType[]): boolean {
    return types.includes(this.current.type);
  }

  private consume(type: TokenType, message?: string): Token {
    if (this.current.type === type) {
      const token = this.current;
      this.advance();
      return token;
    }
    
    throw new ParseError(
      message || `Expected ${type}, got ${this.current.type}`,
      this.current.start,
      this.current
    );
  }

  private createNode<T extends ASTNode>(
    type: T['type'],
    start: Position,
    end: Position,
    props: Omit<T, 'type' | 'start' | 'end'> = {} as any
  ): T {
    return {
      type,
      start,
      end,
      ...props
    } as T;
  }

  // Main parsing entry point
  public parse(): ExpressionNode {
    const expr = this.parseExpression();
    
    if (this.current.type !== TokenType.EOF) {
      throw new ParseError('Unexpected token after expression', this.current.start, this.current);
    }
    
    return expr;
  }

  // Core Pratt parsing expression method
  private parseExpression(precedence: Precedence = Precedence.LOWEST): ExpressionNode {
    const prefixFn = this.prefixParseFns.get(this.current.type);
    if (!prefixFn) {
      throw new ParseError(
        `No prefix parse function found for token type: ${this.current.type}`,
        this.current.start,
        this.current
      );
    }

    let left = prefixFn();

    // Pratt parsing loop: keep consuming tokens with higher precedence
    // Check current token for termination and next token for precedence
    while (!this.isTerminatingToken(this.current.type) &&
           precedence < this.currentPrecedence()) {
      const infixFn = this.infixParseFns.get(this.current.type);
      if (!infixFn) {
        return left;
      }

      left = infixFn(left);
    }

    return left;
  }

  // Prefix parsing functions (nud - null denotation)
  
  private parseIdentifierOrFunctionCall(): ExpressionNode {
    const start = this.current.start;
    
    if (!this.match(TokenType.IDENTIFIER)) {
      throw new ParseError(
        `Expected identifier`,
        this.current.start,
        this.current
      );
    }

    // Check if this is a function call
    if (this.peek().type === TokenType.LPAREN) {
      const name = this.advance();
      this.consume(TokenType.LPAREN, 'Expected "("');
      const argument = this.parseExpression();
      const end = this.consume(TokenType.RPAREN, 'Expected ")"');
      
      return this.createNode<FunctionCallNode>(
        'FunctionCall',
        name.start,
        end.end,
        { name: name.value, argument }
      );
    }

    // Regular identifier/variable
    const token = this.advance();
    return this.createNode<VariableNode>(
      'Variable',
      start,
      token.end,
      { name: token.value }
    );
  }

  private parseStringLiteral(): ExpressionNode {
    const start = this.current.start;
    const token = this.advance();
    return this.createNode<LiteralNode>(
      'Literal',
      start,
      token.end,
      { valueType: 'string', value: token.value }
    );
  }

  private parseNumber(): ExpressionNode {
    const start = this.current.start;
    const token = this.advance();
    return this.createNode<LiteralNode>(
      'Literal',
      start,
      token.end,
      { valueType: 'number', value: parseFloat(token.value) }
    );
  }

  private parseInteger(): ExpressionNode {
    const start = this.current.start;
    const token = this.advance();
    return this.createNode<LiteralNode>(
      'Literal',
      start,
      token.end,
      { valueType: 'integer', value: parseInt(token.value, 10) }
    );
  }

  private parseBoolean(): ExpressionNode {
    const start = this.current.start;
    const token = this.advance();
    return this.createNode<LiteralNode>(
      'Literal',
      start,
      token.end,
      { valueType: 'boolean', value: token.type === TokenType.TRUE }
    );
  }

  private parseNull(): ExpressionNode {
    const start = this.current.start;
    const token = this.advance();
    return this.createNode<LiteralNode>(
      'Literal',
      start,
      token.end,
      { valueType: 'null', value: null }
    );
  }

  private parseUnaryExpression(): ExpressionNode {
    const start = this.advance();
    const operand = this.parseExpression(Precedence.UNARY);
    
    return this.createNode<UnaryExpressionNode>(
      'UnaryExpression',
      start.start,
      operand.end,
      { operator: 'not', operand }
    );
  }

  private parseGroupedExpression(): ExpressionNode {
    this.advance(); // consume (
    const expr = this.parseExpression();
    this.consume(TokenType.RPAREN, 'Expected ")"');
    return expr;
  }

  // Handle template expressions - needs special logic
  private parseTemplateExpression(): ExpressionNode {
    const nextToken = this.peek();
    if (nextToken.type === TokenType.RANGE) {
      return this.parseRange();
    } else if (nextToken.type === TokenType.IF) {
      return this.parseConditional();
    } else {
      const start = this.advance().start; // consume {{
      const expression = this.parseExpression();
      const end = this.consume(TokenType.TEMPLATE_END, 'Expected "}}"').end;

      return this.createNode<TemplateExpressionNode>(
        'TemplateExpression',
        start,
        end,
        { expression }
      );
    }
  }

  // Infix parsing functions (led - left denotation)
  
  private parseBinaryExpression(left: ExpressionNode): ExpressionNode {
    const operatorToken = this.current;
    const precedence = this.currentPrecedence();
    
    // Map token types to operator strings
    const operatorMap = {
      [TokenType.OR]: '||' as const,
      [TokenType.AND]: '&&' as const,
      [TokenType.IN]: 'in' as const,
      [TokenType.EQ]: '==' as const,
      [TokenType.NE]: '!=' as const,
      [TokenType.GT]: '>' as const,
      [TokenType.LT]: '<' as const,
      [TokenType.GTE]: '>=' as const,
      [TokenType.LTE]: '<=' as const,
      [TokenType.DEFAULT]: '??' as const
    };

    const operator = operatorMap[operatorToken.type as keyof typeof operatorMap];
    if (!operator) {
      throw new ParseError(
        `Unknown binary operator: ${operatorToken.type}`,
        operatorToken.start,
        operatorToken
      );
    }

    this.advance();
    const right = this.parseExpression(precedence);
    
    return this.createNode<BinaryExpressionNode>(
      'BinaryExpression',
      left.start,
      right.end,
      { operator, left, right }
    );
  }

  private parseFieldAccess(left: ExpressionNode): ExpressionNode {
    this.advance(); // consume .
    const field = this.consume(TokenType.IDENTIFIER, 'Expected field name after "."');
    
    return this.createNode<FieldAccessNode>(
      'FieldAccess',
      left.start,
      field.end,
      {
        object: left,
        field: field.value,
        computed: false,
        optional: false
      }
    );
  }

  private parseComputedAccess(left: ExpressionNode): ExpressionNode {
    this.advance(); // consume [
    
    let fieldExpr: ExpressionNode;
    if (this.match(TokenType.SQUOTE)) {
      this.advance();
      // Accept either STRING_LITERAL or IDENTIFIER between single quotes
      const stringToken = this.match(TokenType.STRING_LITERAL) ? 
        this.consume(TokenType.STRING_LITERAL, 'Expected string literal') :
        this.consume(TokenType.IDENTIFIER, 'Expected string literal or identifier');
      this.consume(TokenType.SQUOTE, 'Expected closing single quote');
      
      fieldExpr = this.createNode<LiteralNode>(
        'Literal',
        stringToken.start,
        stringToken.end,
        { valueType: 'string', value: stringToken.value }
      );
    } else {
      fieldExpr = this.parseExpression(Precedence.LOWEST);
    }
    
    const end = this.consume(TokenType.RBRACKET, 'Expected "]"');
    
    return this.createNode<FieldAccessNode>(
      'FieldAccess',
      left.start,
      end.end,
      {
        object: left,
        field: fieldExpr,
        computed: true,
        optional: false
      }
    );
  }

  private parseOptionalChain(left: ExpressionNode): ExpressionNode {
    this.advance(); // consume ?
    
    // Start an optional chain
    const chain: Array<{ type: 'field' | 'computed'; value: string | ExpressionNode }> = [];
    let lastPosition = this.current.start || left.end;
    
    // Continue parsing access operations for the optional chain
    while (this.match(TokenType.DOT, TokenType.LBRACKET)) {
      if (this.match(TokenType.DOT)) {
        this.advance();
        const field = this.consume(TokenType.IDENTIFIER, 'Expected field name after "."');
        chain.push({ type: 'field', value: field.value });
        lastPosition = field.end;
      } else if (this.match(TokenType.LBRACKET)) {
        this.advance();
        
        let value: string | ExpressionNode;
        if (this.match(TokenType.SQUOTE)) {
          this.advance();
          // Accept either STRING_LITERAL or IDENTIFIER between single quotes
          const stringToken = this.match(TokenType.STRING_LITERAL) ? 
            this.consume(TokenType.STRING_LITERAL, 'Expected string literal') :
            this.consume(TokenType.IDENTIFIER, 'Expected string literal or identifier');
          this.consume(TokenType.SQUOTE, 'Expected closing single quote');
          value = stringToken.value;
        } else {
          value = this.parseExpression();
        }
        
        const end = this.consume(TokenType.RBRACKET, 'Expected "]"');
        chain.push({ type: 'computed', value });
        lastPosition = end.end;
      }
    }
    
    return this.createNode<OptionalChainNode>(
      'OptionalChain',
      left.start,
      lastPosition,
      {
        object: left,
        chain
      }
    );
  }

  // Keep existing specialized parsing methods but update them to use new parseExpression

  private parseArray(): ArrayNode {
    const start = this.advance().start; // consume [
    const elements: ExpressionNode[] = [];

    if (!this.match(TokenType.RBRACKET)) {
      do {
        elements.push(this.parseExpression());
      } while (this.match(TokenType.COMMA) && this.advance());
    }

    const end = this.consume(TokenType.RBRACKET, 'Expected "]"').end;

    return this.createNode<ArrayNode>(
      'Array',
      start,
      end,
      { elements }
    );
  }

  private parseObject(): ObjectNode {
    const start = this.advance().start; // consume {
    const properties: Array<{ key: ExpressionNode; value: ExpressionNode }> = [];

    if (!this.match(TokenType.RBRACE)) {
      do {
        const key = this.parseStringTemplate(); // Object keys are string templates
        this.consume(TokenType.COLON, 'Expected ":"');
        const value = this.parseExpression();
        properties.push({ key, value });
      } while (this.match(TokenType.COMMA) && this.advance());
    }

    const end = this.consume(TokenType.RBRACE, 'Expected "}"').end;

    return this.createNode<ObjectNode>(
      'Object',
      start,
      end,
      { properties }
    );
  }

  private parseStringTemplate(): StringTemplateNode {
    const start = this.advance().start; // consume "
    const parts: Array<LiteralNode | ExpressionNode> = [];

    while (!this.match(TokenType.DQUOTE) && !this.match(TokenType.EOF)) {
      if (this.match(TokenType.STRING_LITERAL)) {
        const token = this.advance();
        parts.push(this.createNode<LiteralNode>(
          'Literal',
          token.start,
          token.end,
          { valueType: 'string', value: token.value }
        ));
      } else if (this.match(TokenType.TEMPLATE_START)) {
        this.advance();
        const expr = this.parseExpression();
        this.consume(TokenType.TEMPLATE_END, 'Expected "}}"');
        parts.push(expr);
      } else {
        break;
      }
    }

    const end = this.consume(TokenType.DQUOTE, 'Expected closing "\""').end;

    return this.createNode<StringTemplateNode>(
      'StringTemplate',
      start,
      end,
      { parts }
    );
  }

  private parseRange(): RangeNode {
    const start = this.advance().start; // consume {{
    this.consume(TokenType.RANGE, 'Expected "range"');

    let index: string | null = null;
    if (this.match(TokenType.IDENTIFIER)) {
      index = this.advance().value;
      this.consume(TokenType.COMMA, 'Expected ","');
    } else if (this.match(TokenType.UNDERSCORE)) {
      this.advance();
      this.consume(TokenType.COMMA, 'Expected ","');
    }

    const variable = this.consume(TokenType.IDENTIFIER, 'Expected variable name').value;
    this.consume(TokenType.ASSIGN, 'Expected ":="');
    const iterable = this.parseExpression();
    this.consume(TokenType.TEMPLATE_END, 'Expected "}}"');

    const body = this.parseExpression();

    this.consume(TokenType.TEMPLATE_START, 'Expected "{{"');
    this.consume(TokenType.END, 'Expected "end"');
    const end = this.consume(TokenType.TEMPLATE_END, 'Expected "}}"').end;

    return this.createNode<RangeNode>(
      'Range',
      start,
      end,
      { index, variable, iterable, body }
    );
  }

  private parseConditional(): ConditionalNode {
    const start = this.advance().start; // consume {{
    this.consume(TokenType.IF, 'Expected "if"');
    const condition = this.parseExpression();
    this.consume(TokenType.TEMPLATE_END, 'Expected "}}"');

    const thenExpression = this.parseExpression();

    const elifs: Array<{ condition: ExpressionNode; expression: ExpressionNode }> = [];

    while (this.match(TokenType.TEMPLATE_START) && this.peek().type === TokenType.ELIF) {
      this.advance();
      this.consume(TokenType.ELIF, 'Expected "elif"');
      const elifCondition = this.parseExpression();
      this.consume(TokenType.TEMPLATE_END, 'Expected "}}"');
      const elifExpression = this.parseExpression();
      elifs.push({ condition: elifCondition, expression: elifExpression });
    }

    this.consume(TokenType.TEMPLATE_START, 'Expected "{{"');
    this.consume(TokenType.ELSE, 'Expected "else"');
    this.consume(TokenType.TEMPLATE_END, 'Expected "}}"');

    const elseExpression = this.parseExpression();

    this.consume(TokenType.TEMPLATE_START, 'Expected "{{"');
    this.consume(TokenType.END, 'Expected "end"');
    const end = this.consume(TokenType.TEMPLATE_END, 'Expected "}}"').end;

    return this.createNode<ConditionalNode>(
      'Conditional',
      start,
      end,
      { condition, thenExpression, elifs, elseExpression }
    );
  }
}

// Utility functions
export function parseKriti(tokens: Token[]): ExpressionNode {
  const parser = new KritiParser(tokens);
  return parser.parse();
}