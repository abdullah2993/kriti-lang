// Kriti Template Language Lexer in TypeScript (No Regex)

export interface Position {
    line: number;
    column: number;
    offset: number;
  }
  
  export interface Token {
    type: TokenType;
    value: string;
    start: Position;
    end: Position;
  }
  
  export enum TokenType {
    // Literals
    STRING = 'STRING',
    NUMBER = 'NUMBER',
    INTEGER = 'INTEGER',
    BOOLEAN = 'BOOLEAN',
    NULL = 'NULL',
    IDENTIFIER = 'IDENTIFIER',
    
    // Keywords
    IF = 'IF',
    ELIF = 'ELIF',
    ELSE = 'ELSE',
    END = 'END',
    RANGE = 'RANGE',
    IN = 'IN',
    NOT = 'NOT',
    TRUE = 'TRUE',
    FALSE = 'FALSE',
    
    // Operators
    EQ = 'EQ',           // ==
    NE = 'NE',           // !=
    GT = 'GT',           // >
    LT = 'LT',           // <
    GTE = 'GTE',         // >=
    LTE = 'LTE',         // <=
    AND = 'AND',         // &&
    OR = 'OR',           // ||
    DEFAULT = 'DEFAULT', // ??
    ASSIGN = 'ASSIGN',   // :=
    
    // Punctuation
    COLON = 'COLON',         // :
    DOT = 'DOT',             // .
    COMMA = 'COMMA',         // ,
    QUESTION = 'QUESTION',   // ?
    SQUOTE = 'SQUOTE',       // '
    UNDERSCORE = 'UNDERSCORE', // _
    LPAREN = 'LPAREN',       // (
    RPAREN = 'RPAREN',       // )
    LBRACE = 'LBRACE',       // {
    RBRACE = 'RBRACE',       // }
    LBRACKET = 'LBRACKET',   // [
    RBRACKET = 'RBRACKET',   // ]
    DQUOTE = 'DQUOTE',       // "
    
    // Template delimiters
    TEMPLATE_START = 'TEMPLATE_START', // {{
    TEMPLATE_END = 'TEMPLATE_END',     // }}
    
    // String template parts
    STRING_LITERAL = 'STRING_LITERAL',
    
    // Special
    EOF = 'EOF',
    NEWLINE = 'NEWLINE',
    WHITESPACE = 'WHITESPACE',
    COMMENT = 'COMMENT',
  }
  
  // Character class utility functions
class CharUtils {
    static isDigit(char: string): boolean {
      const code = char.charCodeAt(0);
      return code >= 48 && code <= 57; // '0' to '9'
    }
  
    static isLetter(char: string): boolean {
      const code = char.charCodeAt(0);
      return (code >= 65 && code <= 90) || (code >= 97 && code <= 122); // 'A'-'Z' or 'a'-'z'
    }
  
    static isAlphaNumeric(char: string): boolean {
      return this.isLetter(char) || this.isDigit(char);
    }
  
    static isIdentifierStart(char: string): boolean {
      return this.isLetter(char) || char === '$';
    }
  
    static isIdentifierChar(char: string): boolean {
      return this.isAlphaNumeric(char) || char === '_' || char === '$' || char === '-';
    }
  
    static isHexDigit(char: string): boolean {
      const code = char.charCodeAt(0);
      return (code >= 48 && code <= 57) ||   // '0'-'9'
             (code >= 65 && code <= 70) ||   // 'A'-'F'
             (code >= 97 && code <= 102);    // 'a'-'f'
    }
  
    static isWhitespace(char: string): boolean {
      return char === ' ' || char === '\t' || char === '\r';
    }
  
    static isLineTerminator(char: string): boolean {
      return char === '\n';
    }
  
    static isQuote(char: string): boolean {
      return char === '"' || char === "'";
    }
  
    static hexToDecimal(hex: string): number {
      let result = 0;
      for (let i = 0; i < hex.length; i++) {
        const char = hex[i]!;
        const code = char.charCodeAt(0);
        let digit: number;
        
        if (code >= 48 && code <= 57) { // '0'-'9'
          digit = code - 48;
        } else if (code >= 65 && code <= 70) { // 'A'-'F'
          digit = code - 65 + 10;
        } else if (code >= 97 && code <= 102) { // 'a'-'f'
          digit = code - 97 + 10;
        } else {
          return -1; // Invalid hex digit
        }
        
        result = result * 16 + digit;
      }
      return result;
    }
}
  
class LexerError extends Error {
    constructor(
      message: string,
      public position: Position
    ) {
      super(`Lexer error at line ${position.line}, column ${position.column}: ${message}`);
      this.name = 'LexerError';
    }
  }
  
  export class KritiLexer {
    private input: string;
    private position: number = 0;
    private line: number = 1;
    private column: number = 1;
    private tokens: Token[] = [];
    private inStringTemplate: boolean = false;
    private templateDepth: number = 0;
  
    constructor(input: string) {
      this.input = input;
    }
  
    private getCurrentPosition(): Position {
      return {
        line: this.line,
        column: this.column,
        offset: this.position
      };
    }
  
    private peek(offset: number = 0): string {
      const pos = this.position + offset;
      return pos < this.input.length ? this.input[pos]! : '';
    }
  
    private advance(): string {
      if (this.position >= this.input.length) {
        return '';
      }
      
      const char = this.input[this.position]!;
      this.position++;
      
      if (char === '\n') {
        this.line++;
        this.column = 1;
      } else {
        this.column++;
      }
      
      return char;
    }
  
    private skipWhitespace(): void {
      while (this.position < this.input.length && CharUtils.isWhitespace(this.peek())) {
        this.advance();
      }
    }
  
    private skipComment(): void {
      if (this.peek() === '#') {
        while (this.position < this.input.length && !CharUtils.isLineTerminator(this.peek())) {
          this.advance();
        }
      }
    }
  
    private readEscapeSequence(): string {
      const escaped = this.advance();
      switch (escaped) {
        case 'n': return '\n';
        case 't': return '\t';
        case 'r': return '\r';
        case 'b': return '\b';
        case 'f': return '\f';
        case '\\': return '\\';
        case '"': return '"';
        case '/': return '/';
        case '{': return '{';
        case 'u': {
          // Unicode escape sequence
          let hex = '';
          for (let i = 0; i < 4; i++) {
            const char = this.peek();
            if (!CharUtils.isHexDigit(char)) {
              throw new LexerError('Invalid unicode escape sequence', this.getCurrentPosition());
            }
            hex += this.advance();
          }
          const codePoint = CharUtils.hexToDecimal(hex);
          return String.fromCharCode(codePoint);
        }
        default:
          return escaped;
      }
    }
  
    private readString(): string {
      let value = '';
      this.advance(); // Skip opening quote
      
      while (this.position < this.input.length) {
        const char = this.peek();
        
        if (char === '"') {
          this.advance(); // Skip closing quote
          break;
        }
        
        if (char === '\\') {
          this.advance(); // Skip backslash
          value += this.readEscapeSequence();
        } else if (char === '{' && this.peek(1) === '{') {
          // This is a template interpolation, we'll handle it differently
          break;
        } else {
          value += this.advance();
        }
      }
      
      return value;
    }
  
    private readNumber(): { value: string; isDecimal: boolean } {
      let value = '';
      let isDecimal = false;
      
      // Handle negative sign
      if (this.peek() === '-') {
        value += this.advance();
      }
      
      // Read integer part
      while (CharUtils.isDigit(this.peek())) {
        value += this.advance();
      }
      
      // Read decimal part
      if (this.peek() === '.' && CharUtils.isDigit(this.peek(1))) {
        isDecimal = true;
        value += this.advance(); // .
        while (CharUtils.isDigit(this.peek())) {
          value += this.advance();
        }
      }
      
      // Read exponent part
      const expChar = this.peek();
      if (expChar === 'e' || expChar === 'E') {
        isDecimal = true;
        value += this.advance(); // e or E
        const signChar = this.peek();
        if (signChar === '+' || signChar === '-') {
          value += this.advance(); // + or -
        }
        while (CharUtils.isDigit(this.peek())) {
          value += this.advance();
        }
      }
      
      return { value, isDecimal };
    }
  
    private readIdentifier(): string {
      let value = '';
      
      // Handle optional $ prefix
      if (this.peek() === '$') {
        value += this.advance();
      }
      
      // First character must be a letter
      if (CharUtils.isLetter(this.peek())) {
        value += this.advance();
      }
      
      // Subsequent characters
      while (CharUtils.isIdentifierChar(this.peek())) {
        value += this.advance();
      }
      
      return value;
    }
  
    private readStringTemplatePart(): string {
      let value = '';
      
      while (this.position < this.input.length) {
        const char = this.peek();
        
        if (char === '"') {
          break; // End of string template
        }
        
        if (char === '{' && this.peek(1) === '{') {
          break; // Start of template expression
        }
        
        if (char === '\\') {
          this.advance(); // Skip backslash
          value += this.readEscapeSequence();
        } else {
          value += this.advance();
        }
      }
      
      return value;
    }
  
    private createToken(type: TokenType, value: string, start: Position): Token {
      return {
        type,
        value,
        start,
        end: this.getCurrentPosition()
      };
    }
  
    private getKeywordType(value: string): TokenType | null {
      switch (value) {
        case 'if': return TokenType.IF;
        case 'elif': return TokenType.ELIF;
        case 'else': return TokenType.ELSE;
        case 'end': return TokenType.END;
        case 'null': return TokenType.NULL;
        case 'range': return TokenType.RANGE;
        case 'in': return TokenType.IN;
        case 'not': return TokenType.NOT;
        case 'true': return TokenType.TRUE;
        case 'false': return TokenType.FALSE;
        default: return null;
      }
    }
  
    private matchTwoCharOperator(): { type: TokenType; value: string } | null {
      const char1 = this.peek();
      const char2 = this.peek(1);
      const twoChar = char1 + char2;
      
      switch (twoChar) {
        case '==': return { type: TokenType.EQ, value: '==' };
        case '!=': return { type: TokenType.NE, value: '!=' };
        case '>=': return { type: TokenType.GTE, value: '>=' };
        case '<=': return { type: TokenType.LTE, value: '<=' };
        case '&&': return { type: TokenType.AND, value: '&&' };
        case '||': return { type: TokenType.OR, value: '||' };
        case '??': return { type: TokenType.DEFAULT, value: '??' };
        case ':=': return { type: TokenType.ASSIGN, value: ':=' };
        case '{{': return { type: TokenType.TEMPLATE_START, value: '{{' };
        case '}}': return { type: TokenType.TEMPLATE_END, value: '}}' };
        default: return null;
      }
    }
  
    private getSingleCharTokenType(char: string): TokenType | null {
      switch (char) {
        case ':': return TokenType.COLON;
        case '.': return TokenType.DOT;
        case ',': return TokenType.COMMA;
        case '?': return TokenType.QUESTION;
        case "'": return TokenType.SQUOTE;
        case '_': return TokenType.UNDERSCORE;
        case '(': return TokenType.LPAREN;
        case ')': return TokenType.RPAREN;
        case '{': return TokenType.LBRACE;
        case '}': return TokenType.RBRACE;
        case '[': return TokenType.LBRACKET;
        case ']': return TokenType.RBRACKET;
        case '>': return TokenType.GT;
        case '<': return TokenType.LT;
        default: return null;
      }
    }
  
    private isNumberStart(char: string, nextChar: string): boolean {
      return CharUtils.isDigit(char) || (char === '-' && CharUtils.isDigit(nextChar));
    }
  
    public tokenize(): Token[] {
      this.tokens = [];
      
      while (this.position < this.input.length) {
        const start = this.getCurrentPosition();
        const char = this.peek();
        
        // Skip whitespace (except newlines)
        if (CharUtils.isWhitespace(char)) {
          this.skipWhitespace();
          continue;
        }
        
        // Handle newlines
        if (CharUtils.isLineTerminator(char)) {
          this.advance();
          continue;
        }
        
        // Skip comments
        if (char === '#') {
          this.skipComment();
          continue;
        }
        
        // String templates
        if (char === '"') {
          this.inStringTemplate = true;
          this.advance(); // Skip opening quote
          this.tokens.push(this.createToken(TokenType.DQUOTE, '"', start));
          
          // Read string template parts
          while (this.position < this.input.length && this.inStringTemplate) {
            const partStart = this.getCurrentPosition();
            
            if (this.peek() === '"') {
              // End of string template
              this.advance();
              this.tokens.push(this.createToken(TokenType.DQUOTE, '"', partStart));
              this.inStringTemplate = false;
              break;
            }
            
            if (this.peek() === '{' && this.peek(1) === '{') {
              // Template expression start
              this.advance();
              this.advance();
              this.tokens.push(this.createToken(TokenType.TEMPLATE_START, '{{', partStart));
              this.templateDepth++;
              
              // Recursively tokenize the expression inside
              this.tokenizeExpression();
              continue;
            }
            
            // Regular string content
            const content = this.readStringTemplatePart();
            if (content) {
              this.tokens.push(this.createToken(TokenType.STRING_LITERAL, content, partStart));
            }
          }
          continue;
        }
        
        // Check for two-character operators first
        const twoCharOp = this.matchTwoCharOperator();
        if (twoCharOp) {
          this.advance();
          this.advance();
          this.tokens.push(this.createToken(twoCharOp.type, twoCharOp.value, start));
          
          // Special handling for template starts
          if (twoCharOp.type === TokenType.TEMPLATE_START) {
            this.templateDepth++;
          } else if (twoCharOp.type === TokenType.TEMPLATE_END) {
            this.templateDepth--;
          }
          continue;
        }
        
        // Single-character tokens
        const singleCharType = this.getSingleCharTokenType(char);
        if (singleCharType) {
          this.advance();
          this.tokens.push(this.createToken(singleCharType, char, start));
          continue;
        }
        
        // Numbers
        if (this.isNumberStart(char, this.peek(1))) {
          const { value, isDecimal } = this.readNumber();
          const tokenType = isDecimal ? TokenType.NUMBER : TokenType.INTEGER;
          this.tokens.push(this.createToken(tokenType, value, start));
          continue;
        }
        
        // Identifiers and keywords
        if (CharUtils.isIdentifierStart(char)) {
          const value = this.readIdentifier();
          const keywordType = this.getKeywordType(value);
          
          if (keywordType) {
            this.tokens.push(this.createToken(keywordType, value, start));
          } else {
            this.tokens.push(this.createToken(TokenType.IDENTIFIER, value, start));
          }
          continue;
        }
        
        // If we reach here, it's an unexpected character
        throw new LexerError(`Unexpected character: '${char}' (code: ${char.charCodeAt(0)})`, start);
      }
      
      // Add EOF token
      this.tokens.push(this.createToken(TokenType.EOF, '', this.getCurrentPosition()));
      return this.tokens;
    }
  
    private tokenizeExpression(): void {
      // Handle tokenizing expressions inside template blocks
      let braceDepth = 1;
      
      while (this.position < this.input.length && braceDepth > 0) {
        const start = this.getCurrentPosition();
        const char = this.peek();
        
        // Skip whitespace
        if (CharUtils.isWhitespace(char) || CharUtils.isLineTerminator(char)) {
          if (CharUtils.isLineTerminator(char)) {
            this.advance();
          } else {
            this.skipWhitespace();
          }
          continue;
        }
        
        // Skip comments
        if (char === '#') {
          this.skipComment();
          continue;
        }
        
        // Check for template end
        if (char === '}' && this.peek(1) === '}') {
          this.advance();
          this.advance();
          this.tokens.push(this.createToken(TokenType.TEMPLATE_END, '}}', start));
          braceDepth--;
          this.templateDepth--;
          break;
        }
        
        // Handle nested template expressions
        if (char === '{' && this.peek(1) === '{') {
          this.advance();
          this.advance();
          this.tokens.push(this.createToken(TokenType.TEMPLATE_START, '{{', start));
          braceDepth++;
          this.templateDepth++;
          continue;
        }
        
        // Handle strings inside expressions
        if (char === '"') {
          const content = this.readString();
          this.tokens.push(this.createToken(TokenType.STRING_LITERAL, content, start));
          continue;
        }
        
        // Handle all other token types
        if (!this.tokenizeNextToken()) {
          throw new LexerError(`Unable to tokenize character: '${char}' (code: ${char.charCodeAt(0)})`, start);
        }
      }
    }
  
    private tokenizeNextToken(): boolean {
      const start = this.getCurrentPosition();
      const char = this.peek();
      
      // Two-character operators
      const twoCharOp = this.matchTwoCharOperator();
      if (twoCharOp) {
        this.advance();
        this.advance();
        this.tokens.push(this.createToken(twoCharOp.type, twoCharOp.value, start));
        return true;
      }
      
      // Single-character tokens
      const singleCharType = this.getSingleCharTokenType(char);
      if (singleCharType) {
        this.advance();
        this.tokens.push(this.createToken(singleCharType, char, start));
        return true;
      }
      
      // Numbers
      if (this.isNumberStart(char, this.peek(1))) {
        const { value, isDecimal } = this.readNumber();
        const tokenType = isDecimal ? TokenType.NUMBER : TokenType.INTEGER;
        this.tokens.push(this.createToken(tokenType, value, start));
        return true;
      }
      
      // Identifiers and keywords
      if (CharUtils.isIdentifierStart(char)) {
        const value = this.readIdentifier();
        const keywordType = this.getKeywordType(value);
        
        if (keywordType) {
          this.tokens.push(this.createToken(keywordType, value, start));
        } else {
          this.tokens.push(this.createToken(TokenType.IDENTIFIER, value, start));
        }
        return true;
      }
      
      return false;
    }
  }
  
  export function tokenizeKriti(input: string): Token[] {
    const lexer = new KritiLexer(input);
    return lexer.tokenize();
  }