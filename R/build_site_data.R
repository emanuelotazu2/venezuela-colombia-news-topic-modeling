# Builds site/data.js, the only data the interactive report reads.
# Input: the summary tables in data/tables/ (no article text needed).
# Usage, from the project root:  Rscript R/build_site_data.R
`%|%` <- function(x, y) ifelse(is.na(x), y, x)
suppressPackageStartupMessages({
  library(dplyr)
  library(jsonlite)
})

tables <- "data/tables"
leer <- function(f) read.csv(file.path(tables, f), encoding = "UTF-8", stringsAsFactors = FALSE)

# Topic ids, Spanish names and fixed color slots (slot order = stacking order)
temas <- tibble::tribble(
  ~topic_name,                     ~id,          ~nombre,                         ~slot,
  "Colombia-Venezuela Diplomacy",  "diplomacia", "Diplomacia Colombia–Venezuela", 1,
  "Migration",                     "migracion",  "Migración",                     2,
  "Soccer",                        "futbol",     "Fútbol",                        3,
  "Guerrilla",                     "guerrilla",  "Guerrilla",                     4,
  "Venezuelan Politics",           "politica",   "Política venezolana",           5,
  "Environmental Degradation",     "ambiente",   "Degradación ambiental",         6
)

subtemas <- tibble::tribble(
  ~topic_name,                           ~id,         ~nombre,                           ~slot,
  "Venezuela Migration Crisis",          "crisis",    "Crisis migratoria venezolana",    1,
  "COVID-19",                            "covid",     "COVID-19",                        2,
  "Health",                              "salud",     "Salud",                           3,
  "Colombia-Venezuelan Border Security", "frontera",  "Seguridad en la frontera",        4,
  "Migrant Human Trafficking",           "trata",     "Trata de migrantes",              5,
  "Darien Migration Route",              "darien",    "Ruta del Darién",                 6,
  "Venezuelan Migrants-US",              "eeuu",      "Migrantes venezolanos y EE. UU.", 7,
  "Gaza",                                "gaza",      "Gaza",                            8
)

years <- c(2017L, 2020L, 2023L)

# Headlines are shown as stored, except for a garbled emoji prefix ("????") from the PDF extraction
limpiar <- function(x) trimws(gsub("^\\?+\\s*", "", x))

armar <- function(meta, dist_file, kw_file, titles_file) {
  dist <- leer(dist_file)
  kw   <- leer(kw_file)
  tit  <- leer(titles_file)
  lapply(seq_len(nrow(meta)), function(i) {
    m <- meta[i, ]
    d <- dist %>% filter(topic_name == m$topic_name)
    n <- sapply(years, function(y) { v <- d$num_docs[d$year == y]; if (length(v)) v else 0L })
    p <- sapply(years, function(y) { v <- d$percent_docs[d$year == y]; if (length(v)) v else 0 })
    k <- kw %>% filter(topic_name == m$topic_name) %>% arrange(desc(beta))
    t <- tit %>% filter(topic_name == m$topic_name) %>% arrange(desc(max_gamma))
    list(
      id = m$id, nombre = m$nombre, original = m$topic_name, slot = m$slot,
      n = as.integer(n), pct = round(p, 4),
      palabras = lapply(seq_len(nrow(k)), function(j) list(t = k$term[j], b = signif(k$beta[j], 4))),
      titulares = lapply(seq_len(nrow(t)), function(j) list(t = limpiar(t$title[j]), g = round(t$max_gamma[j], 4)))
    )
  })
}

temas_out    <- armar(temas,    "topic_yearly_distribution.csv",           "topic_keywords.csv",     "top_titles.csv")
subtemas_out <- armar(subtemas, "migration_topic_yearly_distribution.csv", "migration_keywords.csv", "migration_top_titles.csv")

total_anio <- function(lst) as.integer(Reduce(`+`, lapply(lst, `[[`, "n")))

# Largest gamma per article and the per-topic thresholds (mean gamma of each topic)
gam <- leer("gamma_values.csv")$x
thr <- leer("thresholds.csv")$x
cortes <- seq(0, 1, by = 0.05)
hist_n <- as.integer(table(cut(gam, cortes, include.lowest = TRUE)))

datos <- list(
  anios = years,
  total = total_anio(temas_out),
  migracion_total = total_anio(subtemas_out),
  temas = temas_out,
  subtemas = subtemas_out,
  gamma = list(
    n = length(gam),
    min = round(min(gam), 3), max = round(max(gam), 4), media = round(mean(gam), 3),
    sobre_0_5 = sum(gam > 0.5), sobre_0_9 = sum(gam > 0.9),
    umbrales = round(thr, 3),
    sin_asignar = sum(gam <= max(thr)),
    bins = list(desde = cortes[-length(cortes)], n = hist_n)
  )
)

# ---- Article-level extras (dates, per-year headlines, search index) ----
# Need data/articles/classified_articles.csv and classified_migration.csv (licensed, not in the repo).
# Only dates, topics and headlines leave this script; article text never does.
arts_file <- "data/articles/classified_articles.csv"
mig_file  <- "data/articles/classified_migration.csv"
if (file.exists(arts_file) && file.exists(mig_file)) {
  cols <- c("ID", "title", "topic_name", "max_gamma", "date", "year")
  leer_art <- function(f) read.csv(f, encoding = "UTF-8", stringsAsFactors = FALSE, colClasses = "character")[, cols] %>%
    mutate(max_gamma = as.numeric(max_gamma), year = as.integer(year), mes = substr(date, 1, 7), title = limpiar(title))
  arts <- leer_art(arts_file)
  mig  <- leer_art(mig_file)
  # The migration file has its own ID numbering: articles are matched by headline, which is unique in both files
  stopifnot(nrow(arts) == datos$gamma$n, !anyDuplicated(arts$title), !anyDuplicated(mig$title), all(mig$title %in% arts$title))

  meses <- as.vector(outer(sprintf("%02d", 1:12), years, function(m, y) paste0(y, "-", m)))
  meses <- meses[order(meses)]
  mensual <- lapply(temas$topic_name, function(tn) {
    v <- arts %>% filter(topic_name == tn) %>% count(mes)
    as.integer(v$n[match(meses, v$mes)] %|% 0L)
  })
  names(mensual) <- temas$id
  datos$mensual <- list(meses = meses, temas = mensual)

  por_anio <- function(df, tn) lapply(years, function(y) {
    t <- df %>% filter(topic_name == tn, year == y) %>% arrange(desc(max_gamma)) %>% head(5)
    lapply(seq_len(nrow(t)), function(j) list(t = t$title[j], g = round(t$max_gamma[j], 4), f = t$date[j]))
  })
  for (i in seq_along(datos$temas))    datos$temas[[i]]$por_anio    <- por_anio(arts, temas$topic_name[i])
  for (i in seq_along(datos$subtemas)) datos$subtemas[[i]]$por_anio <- por_anio(mig,  subtemas$topic_name[i])

  # Search index: headline, date, topic index, migration subtopic index (-1 if none), loaded on demand
  idx <- arts %>%
    left_join(mig %>% select(title, sub = topic_name), by = "title") %>%
    mutate(ti = match(topic_name, temas$topic_name) - 1L,
           si = ifelse(is.na(sub), -1L, match(sub, subtemas$topic_name) - 1L)) %>%
    arrange(date, ID)
  stopifnot(!anyNA(idx$ti), !anyNA(idx$si), sum(idx$si >= 0) == nrow(mig),
            all(idx$topic_name[idx$si >= 0] == "Migration"))
  writeLines(toJSON(list(temas = temas$id, subtemas = subtemas$id,
                         a = unname(Map(function(t, d, ti, si) list(t, d, ti, si), idx$title, idx$date, idx$ti, idx$si))),
                    auto_unbox = TRUE),
             "site/titulares.json", useBytes = TRUE)
  message("site/titulares.json: ", file.size("site/titulares.json"), " bytes, ", nrow(idx), " titulares")
} else {
  message("Sin data/articles/: se omiten la vista mensual, los titulares por año y el buscador.")
}

dir.create("site", showWarnings = FALSE)
writeLines(
  c("// Generated by R/build_site_data.R from data/tables/. Do not edit by hand.",
    paste0("window.DATOS = ", toJSON(datos, auto_unbox = TRUE, digits = NA), ";")),
  "site/data.js", useBytes = TRUE
)
message("site/data.js: ", file.size("site/data.js"), " bytes; total por año: ",
        paste(datos$total, collapse = ", "), "; gamma sin asignar: ", datos$gamma$sin_asignar)
