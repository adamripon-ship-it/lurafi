<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns:s="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
<xsl:output method="html" encoding="UTF-8" indent="yes"/>
<xsl:template match="/">
<html lang="en"><head><meta charset="utf-8"/><meta name="robots" content="noindex,follow"/>
<title>Mitipi KEVIN – XML sitemap (all languages)</title>
<style>
body{font-family:Inter,-apple-system,Helvetica,Arial,sans-serif;margin:0;background:#f5f5f7;color:#1d1d1f}
header{background:#0b0b0f;color:#fff;padding:32px 40px}h1{margin:0 0 6px;font-size:24px}header p{margin:0;opacity:.75;font-size:14px}
header a{color:#ffd46b}main{padding:24px 40px}table{width:100%;border-collapse:collapse;background:#fff;border-radius:12px;overflow:hidden;font-size:13px}
th{text-align:left;background:#1d1d1f;color:#fff;padding:10px 12px}td{padding:8px 12px;border-top:1px solid #e5e5ea;vertical-align:top}
td a{color:#0066cc;text-decoration:none}.l{display:inline-block;margin:2px 4px 2px 0;padding:1px 6px;border-radius:6px;background:#eef;font-size:11px}
</style></head><body>
<header><h1>Mitipi KEVIN – XML sitemap</h1>
<p><xsl:value-of select="count(s:urlset/s:url)"/> pages, every language (EN, FR, DE, NL, CS) linked with hreflang.
Human sitemap: <a href="https://mitipi.eu/pages/sitemap">EN</a> · <a href="https://mitipi.eu/fr/pages/plan-du-site">FR</a> · <a href="https://mitipi.eu/de/pages/seitenuebersicht">DE</a> · <a href="https://mitipi.eu/nl/pages/site-overzicht">NL</a> · <a href="https://mitipi.eu/cs/pages/prehled-stranek">CS</a>
 — LLM summary: <a href="https://mitipi.eu/pages/llms">EN</a> · <a href="https://mitipi.eu/fr/pages/apercu-ia">FR</a> · <a href="https://mitipi.eu/de/pages/ki-uebersicht">DE</a> · <a href="https://mitipi.eu/nl/pages/ai-overzicht">NL</a> · <a href="https://mitipi.eu/cs/pages/ai-prehled">CS</a>
 — <a href="https://mitipi.eu/llms.txt">llms.txt</a> · <a href="https://mitipi.eu/llms-full.txt">llms-full.txt</a> · <a href="https://mitipi.eu/sitemap.xml">Shopify sitemap index</a></p></header>
<main><table><tr><th>#</th><th>Page</th><th>Last change</th><th>Languages</th></tr>
<xsl:for-each select="s:urlset/s:url"><tr>
<td><xsl:value-of select="position()"/></td>
<td><a href="{s:loc}"><xsl:value-of select="s:loc"/></a></td>
<td><xsl:value-of select="s:lastmod"/></td>
<td><xsl:for-each select="xhtml:link[string-length(@hreflang)=2 or @hreflang='x-default']"><a class="l" href="{@href}"><xsl:value-of select="@hreflang"/></a></xsl:for-each></td>
</tr></xsl:for-each></table></main></body></html>
</xsl:template></xsl:stylesheet>
