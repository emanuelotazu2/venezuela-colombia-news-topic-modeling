# Venezuela–Colombia Relations through the News: A Topic Modeling Analysis

What do Colombian newspapers talk about when they write about Venezuela, and how do those themes
change with major political events? This project applies **Latent Dirichlet Allocation (LDA)** topic
modeling, in Spanish, to **5,061 articles** (4,966 after removing duplicate titles) from *El Tiempo* and *El Espectador* published in 2017,
2020 and 2023, and then zooms into the *migration* topic to find its sub-themes.

**Read the interactive report (in Spanish):** <https://venezuela-colombia.emanuelotazu.com>

The original written report is `report/report.qmd` (render it with Quarto, see below).

## Approach

1. **Corpus:** articles downloaded from Nexis Uni with the keyword "Venezuela" (2017, 2020, 2023),
   extracted from PDF. Two newspapers with different profiles: *El Espectador*, the country's oldest
   (historically left-leaning), and *El Tiempo*, the most widely read (historically right-leaning);
   these labels are simplifications.
2. **Pre-processing:** cleaning, tokenization, Spanish lemmatization and TF-IDF filtering.
3. **Number of topics:** four model-fitness metrics (`ldatuning`: Griffiths2004, Deveaud2014,
   CaoJuan2009, Arun2010) pointed to **6 topics**.
4. **LDA model:** each article is assigned to the topic with the highest gamma value. The pipeline also
   excludes articles whose highest gamma is below the mean gamma of that topic, but in practice none is:
   the lowest highest-gamma is 0.248 and the highest threshold is 0.224, so all 4,966 articles are classified.
5. **Interpretation:** topics were named by reading the most representative articles and top terms,
   with feedback from the course instructor.
6. **Over time and a second level:** topic prevalence per year, and the same method applied again to
   the migration topic.

## Main findings

- Six themes: Colombia–Venezuela diplomacy, environmental degradation, guerrilla, migration, soccer
  and Venezuelan politics.
- Within migration, eight sub-themes, from COVID-19 and border security to the Darién route,
  human trafficking and the effect of US policy changes.
- Media priorities follow the political context: topics and their weight shift with the events of each period, with a sharp rise in coverage in 2023.
- Migration is framed around **vulnerability**, across the Darién crossing, the pandemic and the border.
- Different areas of society (politics, health, security, the economy) interact within the same stories.
- Forced displacement has global connections: an unexpected sub-topic is Gaza, which shares the vulnerability framing.

## Limitations

- **Data access:** Nexis Uni limits how many articles can be retrieved and how.
- **English-oriented tools:** methods built mostly for English were applied to Spanish text, which may affect lemmatization and topic grouping.
- **Limited time for discourse analysis:** topics were named from top terms and representative articles, without a deeper analysis of framing.
- **Computational cost:** fitting and comparing models on thousands of articles is expensive, which limited the configurations tried.

### A note on the "COVID-19" topic

Topics are groups of words that tend to appear together, not date ranges, and each topic was named after
its most frequent vocabulary. The migration sub-topic labelled **COVID-19** gathers health-related terms
(*salud, casos, virus, brote, cuarentena, enfermedad*) and is named after the pandemic because more than
80% of its articles (86 of 104) are from 2020. It also contains 10 articles from 2017, before COVID-19
existed. Reading them shows they are about animal health and health alerts, mostly outbreaks of
foot-and-mouth disease in cattle (with quarantines and culling), plus a rabies case and an alert about
diseases arriving from Venezuela at the border. They share vocabulary with the topic, not its subject.

## Repository layout

```
site/                   the interactive report: what Cloudflare publishes (index.html, styles.css, app.js,
                        data.js built from data/tables/, og.png, _headers, robots.txt, sitemap.xml)
wrangler.jsonc          Cloudflare settings: publish site/ as static files
tools/og.html           source of the link-preview image site/og.png
report/
  report.qmd            the full report (Quarto)
  figures/              timeline, model-fitness, gamma and topic-distance figures
R/
  report_helpers.R      tables and charts used by the report
  build_site_data.R     builds site/data.js from data/tables/
  project_func.R        helper functions used by the pipeline (e.g. de-duplication)
analysis/
  topic_modeling_pipeline.Rmd   full pipeline: preprocessing, LDA, classification, exports
data/
  tables/               summary outputs of the model (top terms, representative titles,
                        topic counts per year, gamma values)
  articles/             NOT included: article text, see "About the data"
```

## Build and publish the interactive report

Cloudflare is connected to this repository: **every push to `main` publishes the `site/` folder** at
<https://venezuela-colombia.emanuelotazu.com>. Cloudflare does not run R: the data file is built locally and
committed. The page uses no external libraries or fonts.

```bash
Rscript R/build_site_data.R   # rebuilds site/data.js (needs dplyr and jsonlite)
python3 -m http.server 8000 --directory site   # preview at http://localhost:8000
```

The month-by-month chart, the headlines by year and the headline search need the classified article files
(`classified_articles.csv`, `classified_migration.csv`) in `data/articles/`. That folder is not in the repository because
the article text is licensed; the script only exports dates, topics and headlines (`site/data.js` and
`site/titulares.json`, which the page loads only when someone uses the search). Without those files the script skips
these parts and the page hides them.

On Cloudflare it is a Worker with static assets (`wrangler.jsonc`, project `venezuela-colombia-report`) connected
to this repository: branch `main`, no build command, deploy command `npx wrangler deploy`. The custom domain is set in
the Worker's settings (Domains & Routes).

## Render the original report

The report only needs the summary tables included in this repository:

```r
install.packages(c("plotly", "knitr", "rmarkdown", "dplyr", "ggplot2"))
```

```bash
quarto render report/report.qmd
```

## About the data

The article text comes from Nexis Uni and is licensed content, so it is **not redistributed** here.
To rerun the full pipeline (`analysis/topic_modeling_pipeline.Rmd`), download the articles yourself
and place the resulting CSV in `data/articles/ALL_articles.csv` with the columns `date`, `title`,
`content`, `source_name`, `language`, `length` and `processed_text`. The pipeline also needs
`tm`, `topicmodels`, `ldatuning`, `LDAvis`, `tidytext`, `lubridate`, `tidyr`, `data.table`, `servr`
and `ggthemes`.

## Authors

Capstone project at Macalester College (COMP 456 / Stats 456, Projects in Data Science), by Maria Sanchez Linares, Nibia Becerra Santillan
and Emanuel Deleon Otazu. Each member presented it individually in a capstone talk; Emanuel's was on 27 February 2025. Emanuel sourced the corpus for the three periods and wrote the code to extract the text from the
PDFs, with one extraction block per newspaper because their page formats differ. He reviewed the research literature on LDA to guide its application to this case and built the
initial Python prototypes, which the team then migrated to R; he ported part of that code, and a
teammate completed the end-to-end R implementation. The original team repository is
[MariaSanchezLinares/COMP_456](https://github.com/MariaSanchezLinares/COMP_456); this one is a
cleaned-up version with the same analysis, reorganized for easier reading and reproduction.

## License

Code and text are released under the [MIT License](LICENSE). The licence does not cover the
original news articles, which belong to their publishers and are not included in this repository.
