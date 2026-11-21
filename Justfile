# Personal site + blog (Astro) and crypto-calculator PWA (public/cc/)

# Install dependencies
install:
    npm install

# Recompute where podcast glossary terms occur in their transcripts
# (src/data/podcasts/*.terms.json). Incremental: unchanged transcripts are
# skipped before pymorphy3 is even imported, so this costs ~40ms as a no-op.
glossary *ARGS:
    @command -v uv >/dev/null || (echo "❌ uv is required for the glossary step — https://docs.astral.sh/uv/" && exit 1)
    @uv run --quiet scripts/glossary_terms.py {{ARGS}}

# Start Astro dev server on http://localhost:4200
dev: glossary
    npm run dev

run:
    @just dev

# Type / content check
check:
    npm run check

# Lint: type-check + unit tests + ban console.log/debugger in shipped JS of the calculator
lint: check
    npm run test
    @echo "Checking for console.log and debugger in public/cc/js/..."
    @! grep -rn "console\\.log\\|debugger" public/cc/js/ || (echo "❌ Found console.log or debugger statements" && exit 1)
    @echo "✓ Lint passed"

# Run unit tests, optionally filtered by file/test name
test NAME='':
    npx vitest run {{NAME}}

# Production build to dist/
build: glossary lint
    npm run build
    @test -f dist/index.html || (echo "❌ Missing dist/index.html" && exit 1)
    @for l in en ru es zh ja fr de; do test -d dist/$l || (echo "❌ Missing dist/$l/" && exit 1); done
    @test -f dist/cc/index.html || (echo "❌ Missing dist/cc/index.html (calculator)" && exit 1)
    @for l in en ru es zh ja fr de; do test -f dist/$l/podcasts/index.html || (echo "❌ Missing dist/$l/podcasts/" && exit 1); done
    @test -f dist/articles/index.html || (echo "❌ Missing dist/articles/ (article translations)" && exit 1)
    @test -f dist/articles/what-makes-art-great/index.html || (echo "❌ Missing dist/articles/what-makes-art-great/" && exit 1)
    @grep -q 'href="https://nabeelqu.substack.com/p/what-makes-art-great"' dist/articles/what-makes-art-great/index.html || (echo "❌ The translated article does not link to its original" && exit 1)
    @grep -q 'href="/articles/what-makes-art-great/"' dist/ru/index.html || (echo "❌ The Russian homepage does not list the translated article" && exit 1)
    @test -f dist/books/index.html || (echo "❌ Missing dist/books/ (book translations)" && exit 1)
    @test -f dist/books/mctb2/index.html || (echo "❌ Missing dist/books/mctb2/" && exit 1)
    @grep -q 'data-read-toggle' dist/books/mctb2/index.html || (echo "❌ Book chapters carry no read toggles" && exit 1)
    @test -f dist/books/mctb2/preface-to-the-second-edition/index.html || (echo "❌ Missing the translated chapter page under dist/books/mctb2/" && exit 1)
    @grep -q 'href="/books/mctb2/preface-to-the-second-edition/"' dist/books/mctb2/index.html || (echo "❌ A translated chapter is not linked from the table of contents" && exit 1)
    @grep -q 'class="term' dist/books/mctb2/preface-to-the-second-edition/index.html || (echo "❌ No glossary terms highlighted in the chapter — run 'just glossary'" && exit 1)
    @grep -rl 'class="term ' dist/ru/podcasts/ >/dev/null 2>&1 || (echo "❌ No glossary terms highlighted in any transcript — run 'just glossary'" && exit 1)
    @test -f dist/sw.js || (echo "❌ Missing dist/sw.js (offline service worker)" && exit 1)
    @grep -q 'const MANIFEST = {' dist/sw.js || (echo "❌ dist/sw.js carries no precache manifest" && exit 1)
    @test -f dist/manifest.webmanifest || (echo "❌ Missing dist/manifest.webmanifest (PWA)" && exit 1)
    @for l in en ru es zh ja fr de; do test -f dist/$l/offline/index.html || (echo "❌ Missing dist/$l/offline/ (service worker fallback)" && exit 1); done
    @echo "✓ Build validation passed"

# Preview production build
preview: build
    npm run preview

# Create a new blog post: just new-post en my-slug "My title"
new-post LANG SLUG TITLE:
    @case "{{LANG}}" in en|ru|es|zh|ja|fr|de) ;; *) echo "LANG must be one of: en ru es zh ja fr de" && exit 1 ;; esac
    @mkdir -p src/content/blog/{{LANG}}
    @test ! -f src/content/blog/{{LANG}}/{{SLUG}}.md || (echo "❌ Post already exists" && exit 1)
    @printf -- "---\ntitle: %s\ndescription: \npubDate: %s\nlang: %s\ndraft: true\ntags: []\n---\n\n" "{{TITLE}}" "$(date -u +%Y-%m-%d)" "{{LANG}}" > src/content/blog/{{LANG}}/{{SLUG}}.md
    @echo "✓ Created src/content/blog/{{LANG}}/{{SLUG}}.md"

# Deploy: build, push dist/ to gh-pages branch via git worktree
deploy: build
    @echo "→ Preparing gh-pages worktree..."
    @git worktree remove --force .gh-pages-worktree 2>/dev/null || true
    @rm -rf .gh-pages-worktree
    @git worktree add -B gh-pages .gh-pages-worktree 2>/dev/null \
      || (git fetch origin gh-pages && git worktree add -B gh-pages .gh-pages-worktree origin/gh-pages)
    @echo "→ Cleaning worktree..."
    @find .gh-pages-worktree -mindepth 1 -maxdepth 1 -not -name '.git' -exec rm -rf {} +
    @echo "→ Copying dist/..."
    @cp -R dist/. .gh-pages-worktree/
    @touch .gh-pages-worktree/.nojekyll
    @echo "→ Committing & pushing..."
    @cd .gh-pages-worktree && git add -A \
      && (git diff --cached --quiet && echo "(no changes)" \
          || git commit -m "deploy: $(git -C .. rev-parse --short HEAD)") \
      && git push --force -u origin gh-pages
    @git worktree remove --force .gh-pages-worktree
    @echo "✓ Deployed. Make sure GitHub Pages source = 'gh-pages' branch in repo settings."
