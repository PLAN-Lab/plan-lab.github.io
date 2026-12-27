(function () {
  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function toParagraphs(text) {
    const trimmed = String(text || '').trim();
    if (!trimmed) return '';
    const paras = trimmed.split(/\n\s*\n/g).map((p) => p.replace(/\s+/g, ' ').trim());
    return paras.map((p) => `<p>${escapeHtml(p)}</p>`).join('');
  }

  function toDateValue(pub) {
    const raw = String(pub.date || '').trim();
    const parsed = raw ? Date.parse(raw) : NaN;
    if (!Number.isNaN(parsed)) return parsed;
    const year = Number(pub.year) || 0;
    if (!year) return 0;
    const fallback = Date.parse(`${year}-01-01`);
    return Number.isNaN(fallback) ? 0 : fallback;
  }

  function byDateDesc(a, b) {
    const ad = toDateValue(a);
    const bd = toDateValue(b);
    if (ad !== bd) return bd - ad;
    const ay = Number(a.year) || 0;
    const by = Number(b.year) || 0;
    if (ay !== by) return by - ay;
    return String(a.title || '').localeCompare(String(b.title || ''));
  }

  function memberMatchesNameList(names, member) {
    const values = Array.isArray(names) ? names : [];
    if (!values.length) return false;
    return values.some((name) => memberSearchSeeds(member).some((seed) => authorMatchesMember(name, seed)));
  }

  function isPriorityFirstAuthorByMember(pub, member) {
    const authors = Array.isArray(pub && pub.authors) ? pub.authors : [];
    if (!authors.length) return false;

    const firstAuthor = authors[0];
    if (memberMatchesNameList([firstAuthor], member)) return true;

    const jointFirstAuthors = Array.isArray(pub && pub.jointFirstAuthors)
      ? pub.jointFirstAuthors
      : Array.isArray(pub && pub.coFirstAuthors)
        ? pub.coFirstAuthors
        : [];
    return memberMatchesNameList(jointFirstAuthors, member);
  }

  function byMemberPriority(member) {
    return function sortMemberPublications(a, b) {
      const aFirstAuthored = isPriorityFirstAuthorByMember(a, member);
      const bFirstAuthored = isPriorityFirstAuthorByMember(b, member);
      if (aFirstAuthored !== bFirstAuthored) return aFirstAuthored ? -1 : 1;
      return byDateDesc(a, b);
    };
  }

  function setLink(el, href) {
    const clean = String(href || '').trim();
    if (!clean) {
      el.style.display = 'none';
      el.removeAttribute('href');
      return;
    }
    el.style.display = '';
    el.href = href;
  }

  function normalizeSearchText(text) {
    let s = String(text || '').toLowerCase();
    if (typeof s.normalize === 'function') {
      s = s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
    }
    s = s.replace(/[^a-z0-9]+/g, ' ');
    return s.trim().replace(/\s+/g, ' ');
  }

  function nameTokens(text) {
    const normalized = normalizeSearchText(text);
    return normalized ? normalized.split(' ') : [];
  }

  function authorMatchesMember(author, memberName) {
    const a = nameTokens(author);
    const m = nameTokens(memberName);
    if (!a.length || !m.length) return false;

    return a.join(' ') === m.join(' ');
  }

  function memberSearchSeeds(member) {
    const seeds = new Set();
    const name = String(member && member.name ? member.name : '').trim();
    if (name) seeds.add(name);

    const aliases = Array.isArray(member && member.aliases) ? member.aliases : [];
    aliases
      .map((a) => String(a || '').trim())
      .filter(Boolean)
      .forEach((alias) => {
        seeds.add(alias);
        const tokens = nameTokens(name);
        const last = tokens[tokens.length - 1] || '';
        if (last && !alias.toLowerCase().includes(last.toLowerCase())) {
          seeds.add(`${alias} ${last}`.trim());
        }
      });

    return Array.from(seeds);
  }

  function memberPublications(publications, member) {
    const seeds = memberSearchSeeds(member);
    if (!seeds.length) return [];
    return publications.filter((p) => {
      const authors = Array.isArray(p.authors) ? p.authors : [];
      return authors.some((a) => seeds.some((seed) => authorMatchesMember(a, seed)));
    });
  }

  async function init() {
    if (!window.PLANContent) return;

    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');

    if (!id) {
      window.location.replace('/#team');
      return;
    }

    const members = await window.PLANContent.getTeam();
    const member = window.PLANContent.findMember(members, id);
    if (!member) {
      const robots = document.createElement('meta');
      robots.name = 'robots';
      robots.content = 'noindex';
      document.head.appendChild(robots);
      const heading = document.getElementById('profile-name');
      if (heading) heading.textContent = 'Member not found';
      const bio = document.getElementById('profile-bio');
      if (bio) bio.innerHTML = '<a href="/#team">View the PLAN Lab team</a>';
      return;
    }

    if (id !== member.id && window.history && window.history.replaceState) {
      params.set('id', member.id);
      const cleanUrl = `${window.location.pathname}?${params.toString()}${window.location.hash}`;
      window.history.replaceState(null, '', cleanUrl);
    }

    // Every resolved profile has its own preferred URL, including legacy aliases.
    const profileUrl = new URL(window.PLANContent.memberProfileUrl(member), 'https://plan-lab.github.io/').href;
    const canonical = document.createElement('link');
    canonical.rel = 'canonical';
    canonical.href = profileUrl;
    document.head.appendChild(canonical);
    const ogUrl = document.createElement('meta');
    ogUrl.setAttribute('property', 'og:url');
    ogUrl.content = profileUrl;
    document.head.appendChild(ogUrl);

    const papersSection = document.getElementById('papers');
    const showPapersBtn =
      document.getElementById('profile-show-papers') || document.querySelector('.btn-papers');
    const papersShowAllLink = document.getElementById('papers-show-all');

    const nameEl = document.getElementById('profile-name');
    const roleEl = document.getElementById('profile-role');
    const avatarEl = document.getElementById('profile-avatar');
    const bioEl = document.getElementById('profile-bio');
    const aliases = Array.isArray(member.aliases) ? member.aliases.filter(Boolean) : [];

    if (nameEl) {
      nameEl.textContent = window.PLANContent.formatMemberName(member);
    }
    if (roleEl) roleEl.textContent = (member.title && member.title[0]) || member.role || '';
    if (avatarEl && member.avatar) {
      avatarEl.src = member.avatar;
      avatarEl.alt = member.name || 'Profile photo';
    }
    if (bioEl) {
      bioEl.innerHTML = toParagraphs(member.bio);
    }

    document.title = (member.name ? `${member.name} | ` : '') + 'PLAN Lab';
    const summary = String(member.bio || '').trim().replace(/\s+/g, ' ');
    const description = summary.length > 165
      ? summary.slice(0, 162).replace(/\s+\S*$/, '') + '…'
      : summary;
    if (description) {
      document.querySelectorAll('meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]')
        .forEach((tag) => { tag.content = description; });
    }
    document.querySelectorAll('meta[property="og:title"], meta[name="twitter:title"]')
      .forEach((tag) => { tag.content = document.title; });

    const emailLink = document.getElementById('profile-email');
    const websiteLink = document.getElementById('profile-website');
    const githubLink = document.getElementById('profile-github');
    const scholarLink = document.getElementById('profile-scholar');

    if (emailLink) setLink(emailLink, member.email ? `mailto:${member.email}` : '');
    if (websiteLink) setLink(websiteLink, member.website);
    if (githubLink) setLink(githubLink, member.github);
    if (scholarLink) setLink(scholarLink, member.googleScholar);

    const publications = await window.PLANContent.getPublications();
    const mine = memberPublications(publications, member).sort(byMemberPriority(member));

    const author = String(member.name || '').trim();
    const alias = aliases.map((value) => String(value || '').trim()).find(Boolean) || '';

    const publicationsParams = new URLSearchParams();
    if (author) publicationsParams.set('author', author);
    if (alias) publicationsParams.set('alias', alias);
    const publicationsSearchUrl = publicationsParams.toString()
      ? `publications.html?${publicationsParams.toString()}`
      : 'publications.html';

    if (showPapersBtn) {
      showPapersBtn.href = publicationsSearchUrl;
      showPapersBtn.style.display = '';
    }

    const papersTitle = document.getElementById('papers-title');
    if (papersTitle) {
      papersTitle.textContent = 'Recent Publications';
    }

    const list = document.getElementById('papers-list');
    if (!list) return;
    list.innerHTML = '';

    if (!mine.length) {
      if (papersSection) papersSection.style.display = 'none';
      return;
    }

    if (papersSection) papersSection.style.display = '';
    if (papersShowAllLink) {
      if (mine.length > 5) {
        papersShowAllLink.href = publicationsSearchUrl;
        papersShowAllLink.textContent = 'Show all papers';
        papersShowAllLink.style.display = '';
      } else {
        papersShowAllLink.style.display = 'none';
      }
    }
    mine.slice(0, 5).forEach((pub) => {
      const item = document.createElement('div');
      item.className = 'paper-item';

      const a = document.createElement('a');
      a.className = 'paper-title';
      a.textContent = pub.title || pub.projectName || 'Untitled';
      const paperUrl = window.PLANContent.doiToUrl(pub.doi);
      if (paperUrl) {
        a.href = paperUrl;
        a.target = '_blank';
        a.rel = 'noreferrer';
      } else {
        a.href = `publications.html#pub-${pub.id}`;
      }

      const meta = document.createElement('p');
      meta.className = 'paper-meta';
      meta.textContent = window.PLANContent.formatVenue(pub.venue, pub.year, pub.venueAbbr);

      item.appendChild(a);
      item.appendChild(meta);
      list.appendChild(item);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      init().catch((e) => console.error(e));
    });
  } else {
    init().catch((e) => console.error(e));
  }
})();
