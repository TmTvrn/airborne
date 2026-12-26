// The browser of Playwright, which may be installed next to this project or for the whole machine. Without a graphics card it draws in software.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const near = createRequire(import.meta.url);
const playwright = () => { try { return near('playwright'); } catch { return near(join(execFileSync('npm', ['root', '-g']).toString().trim(), 'playwright')); } };
export const browser = () => playwright().chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
