export const migration0002 = {
  id: '0002_assistant_message',
  sql: `
ALTER TABLE conversations ADD COLUMN assistant_message TEXT;
`,
}
