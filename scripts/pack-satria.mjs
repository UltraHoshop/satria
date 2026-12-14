import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const upstream = {
	name: '@whiskeysockets/baileys',
	version: '7.2.1',
	integrity: 'sha512-FUTJSG7gNx+bd4aXAyV5HMGpA3NQUzay2aQ2MiL1dTno6vQuclIs6cbmgvpZhnPoAhpnH3EMEUsXsQyBZIuo/w=='
}
const name = '@satriadzk/satria'
const version = '1.0.0'
const repository = 'https://github.com/UltraHoshop/satria'
const destination = resolve(process.argv[2] ?? 'dist/satria')

mkdirSync(destination, { recursive: true })
const workDirectory = mkdtempSync(join(tmpdir(), 'satria-pack-'))
const packageDirectory = join(workDirectory, 'package')
const pack = (cwd, args) => {
	const output = execFileSync('npm', ['pack', '--ignore-scripts', '--json', ...args], {
		cwd,
		encoding: 'utf8',
		stdio: ['ignore', 'pipe', 'inherit']
	})
	return JSON.parse(output)[0]
}

try {
	const download = pack(workDirectory, [
		`${upstream.name}@${upstream.version}`,
		'--registry=https://registry.npmjs.org'
	])
	const tarball = join(workDirectory, download.filename)
	const checksum = createHash('sha512').update(readFileSync(tarball)).digest('base64')
	if (`sha512-${checksum}` !== upstream.integrity) {
		throw new Error('Integritas tarball Baileys berbeda dari rilis yang dipilih')
	}
	execFileSync('tar', ['-xzf', tarball], { cwd: workDirectory })

	const manifestPath = join(packageDirectory, 'package.json')
	const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
	if (manifest.name !== upstream.name || manifest.version !== upstream.version) {
		throw new Error('Identitas paket Baileys berbeda dari rilis yang dipilih')
	}
	manifest.name = name
	manifest.version = version
	manifest.description = 'Satria, distribusi Baileys untuk integrasi WhatsApp Web'
	manifest.homepage = repository
	manifest.repository = { type: 'git', url: `git+${repository}.git` }
	manifest.publishConfig = { access: 'public' }
	manifest.scripts = { preinstall: manifest.scripts.preinstall }
	delete manifest.devDependencies
	writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')

	const entryPath = join(packageDirectory, 'lib/index.js')
	const entry = readFileSync(entryPath, 'utf8')
	const banner = `SATRIA ${version} | Baileys ${upstream.version}`
	writeFileSync(entryPath, entry.trimEnd() + '\n\n' +
		"if (process.env.SATRIA_BANNER === '1') {\n" +
		`  console.info(${JSON.stringify(banner)});\n` +
		'}\n')

	const readmePath = join(packageDirectory, 'README.md')
	const upstreamReadme = readFileSync(readmePath, 'utf8')
	const introduction = [
		'# Satria',
		'',
		`Satria ${version} berbasis paket resmi [Baileys ${upstream.version}](https://www.npmjs.com/package/${upstream.name}/v/${upstream.version}).`,
		'Paket ini mempertahankan API dan tipe dari rilis tersebut. Lisensi MIT dan atribusi pengembang asli disertakan.',
		'',
		'Setelah terbit di npm, tambahkan alias berikut di bagian `dependencies` pada `package.json` bot.',
		'',
		'```json',
		JSON.stringify({ dependencies: { [upstream.name]: `npm:${name}@${version}` } }, null, 2),
		'```',
		'',
		'Jalankan `npm install`. Nama impor di kode tetap `@whiskeysockets/baileys`.',
		'Atur `SATRIA_BANNER=1` di lingkungan Node.js untuk menampilkan banner Satria saat paket diimpor.',
		'',
		'## Dokumentasi Baileys',
		'',
		''
	].join('\n')
	writeFileSync(readmePath, introduction + upstreamReadme)

	const release = pack(packageDirectory, ['--pack-destination', destination])
	for (const required of ['LICENSE', 'README.md', manifest.main, manifest.types]) {
		if (!release.files.some(file => file.path === required)) {
			throw new Error(`File tidak ditemukan dalam paket Satria: ${required}`)
		}
	}
	console.log(join(destination, release.filename))
} finally {
	rmSync(workDirectory, { recursive: true, force: true })
}
