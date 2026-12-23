# Deployment and independent domain

This is a buildless static website. Choose a host for the contents of `dist/`. The source repository is separate from the hosting domain. No registration, DNS modification, external sharing change or purchase is implied by the presence of these instructions.

## Local preview

    npm test
    python3 -m http.server 8080 --directory dist

Open http://localhost:8080. A static hosting service needs no API key, server, database or account login implemented by this application.

## GitHub Pages
To publish only the research site without using ChatGPT Sites, configure a GitHub Pages Actions deployment of `dist/`. GitHub Pages Settings → Build and deployment must use GitHub Actions. A manual workflow is provided, so source commits do not deploy automatically. Activate public hosting only when the project owner approves it; GitHub Pages is usually public even if its source is private.

Official docs:
- https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
- https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site
- https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages

## Custom domain
1. Choose and register an available project name through a registrar. Verify renewal charges and trademark conflicts. Suggestions are descriptive, not confirmed available.
2. Verify domain control in GitHub account settings before pointing the domain at Pages. Set the custom domain in the repository's Pages Settings.
3. Add and verify the DNS records using the exact GitHub documentation: root domain A/ALIAS/ANAME records, and www CNAME pointing to the GitHub Pages account host. Do not place repository paths in DNS. Avoid wildcard records.
4. Wait for validation and HTTPS certificate issuance; enable Enforce HTTPS. Confirm root and www redirect to the intended primary host.

Alternatively, ChatGPT Sites (when supported) can directly bind a verified custom domain to its existing published Site. Preserve its current access policy until the owner explicitly chooses public access. Cloudflare static hosting is another option.

## Email
A domain mailbox or alias can be used for legitimate project correspondence. Forwarding receives mail but does not by itself send authenticated messages under the domain; a hosted mailbox or properly configured SMTP service is required for direct outbound mail. Configure SPF, DKIM and DMARC using the selected provider's official instructions. Domain registration is not proof of an incorporated company or Voyager eligibility.
