# Silverstar Project Management System (SPMS)

Existing SPMS application source code with the current Supabase integration stage.

## Local development

- Node.js 22 recommended
- `npm install`
- `npm run dev`
- `npm run build`

See [GITHUB_SETUP.md](GITHUB_SETUP.md) for GitHub upload and Netlify configuration instructions.

**Security:** Never commit `.env` files or the Supabase service-role secret. The service-role key is used only by the Netlify server-side function.
