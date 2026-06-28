import fs from 'fs';
import path from 'path';

function findFiles(dir: string, extensions: string[], fileList: string[] = []): string[] {
  try {
    const files = fs.readdirSync(dir);
    for (const file of files) {
      if (['node_modules', '.git', 'proc', 'sys', 'dev'].includes(file)) continue;
      const filePath = path.join(dir, file);
      const stat = fs.statSync(filePath);
      if (stat.isDirectory()) {
        findFiles(filePath, extensions, fileList);
      } else {
        const ext = path.extname(file).toLowerCase();
        if (extensions.includes(ext)) {
          fileList.push(filePath);
        }
      }
    }
  } catch (e) {
    // ignore
  }
  return fileList;
}

console.log('Media files:', findFiles('/', ['.mp4', '.jpg', '.jpeg', '.png', '.mov']));
