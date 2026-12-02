# Workspace Rules — First Dev Projects

## Git Workflow (Always Commit & Push)

- After completing and verifying every code, styling, or documentation change, **automatically commit and push** the changes to `origin/main` without waiting to be reminded.
- Keep commits clean and descriptive using Conventional Commits (e.g., `feat:`, `fix:`, `style:`, `docs:`) scoped to the project folder(s) modified.
- Always check `git status` before staging and **never** commit ignored local secrets or credentials (such as `config.js`, `.env`, or API keys).

## UI Craft Standard

- Avoid generic "AI slop" UI defaults—especially overusing bubbly `border-radius: 999px` capsules for every button, nav item, badge, and control, or adding cliché sparkle icons.
- Match button geometry, depth, and surface treatment to each project's domain aesthetic (crisp intentional radii, clear visual hierarchy between primary/secondary/ghost actions, and subtle tactile feedback).
