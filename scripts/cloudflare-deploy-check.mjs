// Cloudflare Pages に公開する前に、公開先が「toma-relay.pages.dev」のプロジェクトであることを確かめる。
// GitHub Actions（.github/workflows/pages.yml）から呼ばれます。
// 確かめられたら、公開に使うブランチ名を GITHUB_OUTPUT に書き出します（本番は Cloudflare 側の本番ブランチ、確認用は「pr-番号」）。
import { appendFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const PROJECT = 'toma-relay';

export async function deploymentSettings({ accountId, token, target, previewBranch, fetcher = fetch }) {
  if (!/^[a-f0-9]{32}$/.test(accountId || '') || !token) {
    throw new Error('GitHub の Environment secrets に CLOUDFLARE_ACCOUNT_ID と CLOUDFLARE_API_TOKEN を登録してください。');
  }
  if (!['production', 'preview'].includes(target)) throw new Error('公開先（DEPLOY_TARGET）は production か preview です。');

  const res = await fetcher(`https://api.cloudflare.com/client/v4/accounts/${accountId}/pages/projects/${PROJECT}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`Cloudflare のプロジェクトを確かめられません（HTTP ${res.status}）。トークンの権限（Cloudflare Pages の編集）とアカウントを確かめてください。`);
  const data = await res.json();
  const project = data.result;
  if (!data.success || project?.name !== PROJECT || project.subdomain !== `${PROJECT}.pages.dev`) {
    throw new Error(`${PROJECT}.pages.dev のプロジェクトが見つからないため、公開を止めました。`);
  }

  const productionBranch = project.production_branch;
  if (!/^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$/.test(productionBranch || '')) throw new Error('Cloudflare の本番ブランチ名を確かめられません。');
  if (target === 'production') return { branch: productionBranch };
  if (!/^pr-[1-9]\d*$/.test(previewBranch || '') || previewBranch === productionBranch) {
    throw new Error('確認用のブランチ名は、本番とは別の「pr-番号」にします。');
  }
  return { branch: previewBranch };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { branch } = await deploymentSettings({
      accountId: process.env.CLOUDFLARE_ACCOUNT_ID,
      token: process.env.CLOUDFLARE_API_TOKEN,
      target: process.env.DEPLOY_TARGET,
      previewBranch: process.env.PREVIEW_BRANCH,
    });
    if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `branch=${branch}\n`);
    console.log(`公開先を確かめました：${PROJECT}（${process.env.DEPLOY_TARGET}）`);
  } catch (e) {
    // Cloudflare の返事はそのまま出さない（アカウントの設定が入っていることがあるため）
    console.error(e instanceof Error ? e.message : 'Cloudflare の確認に失敗しました。');
    process.exitCode = 1;
  }
}
