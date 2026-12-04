/**
 * Showcase / template cards — official Atoms imagery + outbound links.
 * Click opens the matching atoms.dev page, and also fills the local prompt.
 */

/**
 * @typedef {Object} Template
 * @property {string} id
 * @property {string} title
 * @property {string} description
 * @property {string} label
 * @property {string} image - Official CDN poster URL
 * @property {string} href - Official atoms.dev destination
 * @property {string} prompt - Local demo prompt filled on click
 */

const IMG = {
  saas: 'https://public-frontend-cos.metadl.com/commonfile/home/v1.3.x/founder-builds/saas-landing/poster.webp',
  brands:
    'https://public-frontend-cos.metadl.com/commonfile/home/v1.3.x/founder-builds/independent-brands/poster.webp',
  film: 'https://public-frontend-cos.metadl.com/commonfile/home/v1.3.x/founder-builds/film-studio/poster.webp',
  popular:
    'https://public-frontend-cos.metadl.com/commonfile/home/v1.3.x/founder-builds/popular/poster.webp',
  video:
    'https://public-frontend-cos.metadl.com/commonfile/home/v1.3.x/founder-builds/creative-video/poster.webp',
  game: 'https://public-frontend-cos.metadl.com/commonfile/home/v1.3.x/founder-builds/shooting-game/poster.webp',
};

/** @type {Template[]} */
export const TEMPLATES = [
  {
    id: 'saas-landing-page',
    title: 'SaaS landing page',
    description: 'Product hero, feature grid, and conversion CTA.',
    label: 'Landing',
    image: IMG.saas,
    href: 'https://atoms.dev/templates/landing-page',
    prompt:
      '做一个 SaaS 产品落地页：顶部导航、大标题 Hero、功能亮点三栏、客户评价、底部 CTA 注册按钮。暗色现代风格，响应式布局。',
  },
  {
    id: 'independent-brands-and-wholesale',
    title: 'Independent brands',
    description: 'Wholesale marketplace for independent brands.',
    label: 'Commerce',
    image: IMG.brands,
    href: 'https://atoms.dev/templates/full-website',
    prompt:
      '做一个独立品牌批发平台落地页：品牌故事、精选商品网格、批发入驻 CTA、响应式电商风格。',
  },
  {
    id: 'film-studio-website',
    title: 'Film studio website',
    description: 'Cinematic studio site with showreel energy.',
    label: 'Website',
    image: IMG.film,
    href: 'https://atoms.dev/usecases/ai-website-builder',
    prompt:
      '做一个电影工作室官网：全屏视觉 Hero、作品集画廊、关于团队、联系合作表单，电影感暗色调。',
  },
  {
    id: 'popular-recommendation-platform',
    title: 'Recommendation platform',
    description: 'Browse and discover popular picks.',
    label: 'Discover',
    image: IMG.popular,
    href: 'https://atoms.dev/discover',
    prompt:
      '做一个推荐平台页面：分类筛选、热门内容卡片流、点赞收藏交互示意、简洁数据看板风格。',
  },
  {
    id: 'creative-videos',
    title: 'Creative videos',
    description: 'Generate and showcase creative video ideas.',
    label: 'Video',
    image: IMG.video,
    href: 'https://atoms.dev/usecases',
    prompt:
      '做一个创意视频展示站：作品网格、播放器占位、风格标签筛选、创作者简介与 CTA。',
  },
  {
    id: 'endless-runner-game',
    title: 'Shooting game',
    description: 'Playable browser game built with Atoms.',
    label: 'Game',
    image: IMG.game,
    href: 'https://atoms.dev/templates/game',
    prompt:
      '做一个浏览器射击小游戏：开始界面、分数统计、简单敌人生成与键盘操作说明，纯 HTML/CSS/JS。',
  },
];

/**
 * @param {HTMLElement} grid
 * @param {(template: Template) => void} onSelect
 */
export function mountTemplates(grid, onSelect) {
  grid.innerHTML = '';

  for (const template of TEMPLATES) {
    const link = document.createElement('a');
    link.className = 'template-card';
    link.href = template.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.dataset.templateId = template.id;
    link.setAttribute('aria-label', `${template.title} — open on atoms.dev`);
    link.innerHTML = `
      <div class="template-thumb" data-label="${template.label}">
        <img src="${template.image}" alt="${template.title}" loading="lazy" decoding="async" />
      </div>
      <div class="template-body">
        <h3>${template.title}</h3>
        <p>${template.description}</p>
        <span class="template-link-hint">Open on atoms.dev →</span>
      </div>
    `;

    link.addEventListener('click', () => {
      grid.querySelectorAll('.template-card').forEach((el) => el.classList.remove('is-selected'));
      link.classList.add('is-selected');
      onSelect(template);
      // Allow default navigation to official page in a new tab.
    });

    grid.appendChild(link);
  }
}
