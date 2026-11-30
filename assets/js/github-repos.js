'use strict';

const GITHUB_USERNAME = 'FaiGiJoon';
const INITIAL_REPOS = 6;

async function fetchGitHubRepos() {
    const container = document.getElementById('github-repos-container');
    if (!container) return;

    try {
        const response = await fetch(`https://api.github.com/users/${GITHUB_USERNAME}/repos?sort=pushed&per_page=100`);
        if (!response.ok) throw new Error(`GitHub API responded with ${response.status}`);

        const repos = (await response.json())
            // Skip forks, archived repos and this website's own repo
            .filter(repo => !repo.fork && !repo.archived && repo.name.toLowerCase() !== `${GITHUB_USERNAME.toLowerCase()}.github.io`)
            .sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at));

        container.setAttribute('aria-busy', 'false');

        if (repos.length === 0) {
            renderMessage(container, 'No public projects yet.', 'New work will show up here as soon as it is on GitHub.');
            return;
        }
        renderRepos(repos, container);
    } catch (error) {
        console.error('Error fetching GitHub repos:', error);
        container.setAttribute('aria-busy', 'false');
        renderMessage(container, 'Projects couldn’t be loaded right now.', 'GitHub may be rate-limiting requests. You can browse them directly on GitHub instead.');
    }
}

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
}

function safeUrl(url) {
    try {
        const u = new URL(url);
        return u.protocol === 'https:' ? u.href : '#';
    } catch (e) {
        return '#';
    }
}

function prettyName(name) {
    return name.replace(/[-_]+/g, ' ');
}

function formatUpdated(dateString) {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return '';
    return `Updated ${date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}`;
}

function renderMessage(container, title, body) {
    container.innerHTML = `
        <div class="col-span-full card p-8 text-center">
            <p class="font-semibold text-ink">${escapeHtml(title)}</p>
            <p class="text-muted text-sm mt-2">${escapeHtml(body)}</p>
        </div>`;
}

function renderRepos(repos, container) {
    container.innerHTML = '';

    repos.forEach((repo, index) => {
        const card = document.createElement('a');
        if (index >= INITIAL_REPOS) {
            card.style.display = 'none';
            card.dataset.extraRepo = '';
        }
        card.href = safeUrl(repo.html_url);
        card.target = '_blank';
        card.rel = 'noopener noreferrer';
        card.className = 'card is-interactive p-6 flex flex-col group';
        card.setAttribute('aria-label', `${prettyName(repo.name)} on GitHub (opens in a new tab)`);

        card.innerHTML = `
            <div class="flex items-start justify-between mb-5">
                <span class="w-10 h-10 rounded-lg bg-brand/10 flex items-center justify-center" aria-hidden="true">
                    <i data-lucide="folder-git-2" class="w-5 h-5 text-brand"></i>
                </span>
                <i data-lucide="arrow-up-right" class="w-5 h-5 text-faint group-hover:text-brand transition-colors" aria-hidden="true"></i>
            </div>
            <h3 class="text-lg font-semibold text-ink mb-2">${escapeHtml(prettyName(repo.name))}</h3>
            <p class="text-muted text-sm leading-relaxed mb-6 line-clamp-3">${escapeHtml(repo.description || 'No description yet.')}</p>
            <div class="mt-auto flex items-center gap-4 text-xs text-muted">
                ${repo.language ? `
                    <span class="flex items-center gap-1.5">
                        <span class="w-2.5 h-2.5 rounded-full bg-brand" aria-hidden="true"></span>
                        ${escapeHtml(repo.language)}
                    </span>` : ''}
                ${repo.stargazers_count > 0 ? `
                    <span class="flex items-center gap-1">
                        <i data-lucide="star" class="w-3.5 h-3.5" aria-hidden="true"></i>
                        ${escapeHtml(repo.stargazers_count)}
                    </span>` : ''}
                <span class="ml-auto">${escapeHtml(formatUpdated(repo.pushed_at))}</span>
            </div>
        `;

        container.appendChild(card);
    });

    renderShowAllToggle(repos.length, container);

    if (globalThis.lucide) {
        globalThis.lucide.createIcons();
    }
    if (globalThis.observeReveals) {
        globalThis.observeReveals(container);
    } else {
        container.querySelectorAll('.reveal').forEach(el => el.classList.add('active'));
    }
}

function renderShowAllToggle(total, container) {
    const existing = document.getElementById('github-repos-toggle');
    if (existing) existing.remove();
    if (total <= INITIAL_REPOS) return;

    const wrapper = document.createElement('div');
    wrapper.id = 'github-repos-toggle';
    wrapper.className = 'flex justify-center mt-8';

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-secondary';
    button.setAttribute('aria-controls', container.id);
    button.setAttribute('aria-expanded', 'false');

    const setLabel = expanded => {
        button.textContent = expanded ? 'Show fewer projects' : `Show all ${total} projects`;
        button.setAttribute('aria-expanded', String(expanded));
    };
    setLabel(false);

    button.addEventListener('click', () => {
        const expanded = button.getAttribute('aria-expanded') !== 'true';
        container.querySelectorAll('[data-extra-repo]').forEach(card => { card.style.display = expanded ? '' : 'none'; });
        setLabel(expanded);
        if (!expanded) container.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });

    wrapper.appendChild(button);
    container.insertAdjacentElement('afterend', wrapper);
}

document.addEventListener('DOMContentLoaded', fetchGitHubRepos);
