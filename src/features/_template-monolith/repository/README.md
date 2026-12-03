# repository/

Data access, one file per area. `import "server-only";` at the top. Scope every query by owner so a forgotten check upstream cannot leak rows; return plain serialisable data.
