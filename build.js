import { execSync } from 'child_process';

console.log('--- Usha Hospital Smart Build ---');

try {
  // If we are deploying to static hosts like Vercel or Netlify, compile only the frontend assets
  if (process.env.VERCEL || process.env.NOW_BUILDER || process.env.NETLIFY) {
    console.log('Detected Static Hosting Environment (Vercel/Netlify).');
    console.log('Building frontend assets only...');
    execSync('vite build', { stdio: 'inherit' });
  } else {
    console.log('Building for Production Container (Cloud Run / AI Studio).');
    console.log('Building frontend assets and bundling Express server...');
    execSync('vite build && esbuild server.ts --bundle --platform=node --format=cjs --packages=external --sourcemap --outfile=dist/server.cjs', { stdio: 'inherit' });
  }
  console.log('Build completed successfully!');
} catch (error) {
  console.error('Build failed during step execution:', error);
  process.exit(1);
}
