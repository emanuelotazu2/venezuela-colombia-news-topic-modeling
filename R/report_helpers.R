# Tables and charts used by report/report.qmd.
# Reads only the small summary tables in data/tables/ (no article text needed).
library(dplyr)
library(ggplot2)

tables_dir <- "../data/tables"

topic_yearly_distribution  <- read.csv(file.path(tables_dir, "topic_yearly_distribution.csv"))
migration_yearly_distribution <- read.csv(file.path(tables_dir, "migration_topic_yearly_distribution.csv"))

# Top 5 words / articles per topic ------------------------------------------
top_words <- function(path) {
  read.csv(path) %>%
    transmute(`Topic Name` = topic_name, beta, Term = term) %>%
    group_by(`Topic Name`) %>%
    slice_max(beta, n = 5)
}

top_articles <- function(path) {
  read.csv(path) %>%
    transmute(`Topic Name` = topic_name, max_gamma, Title = title) %>%
    group_by(`Topic Name`) %>%
    slice_max(max_gamma, n = 5)
}

keywords           <- top_words(file.path(tables_dir, "topic_keywords.csv"))
titles             <- top_articles(file.path(tables_dir, "top_titles.csv"))
migration_keywords <- top_words(file.path(tables_dir, "migration_keywords.csv"))
migration_titles   <- top_articles(file.path(tables_dir, "migration_top_titles.csv"))

# Topic distribution per year -----------------------------------------------
topic_colors <- c("#1f78b4", "#33a02c", "#e31a1c", "#ff7f00", "#6a3d9a", "#b15928", "#a6cee3", "#b2df8a")

topic_distribution_plot <- function(data) {
  ggplot(data, aes(x = year, y = num_docs, fill = as.factor(topic_name))) +
    geom_bar(stat = "identity", position = "dodge", width = 0.7) +
    scale_fill_manual(values = topic_colors) +
    labs(title = "Topic Distribution per Year (Count of Papers)",
         subtitle = "Number of papers assigned to each topic per year",
         x = "Year", y = "Number of Papers", fill = "Topic") +
    theme_minimal() +
    theme(plot.title = element_text(face = "bold", size = 16, hjust = 0.5),
          plot.subtitle = element_text(size = 14, hjust = 0.5),
          legend.position = "top",
          legend.title = element_text(face = "bold"),
          axis.title = element_text(size = 14, face = "bold"),
          axis.text = element_text(size = 12),
          panel.grid.minor = element_blank())
}

topic_dist           <- topic_distribution_plot(topic_yearly_distribution)
migration_topic_dist <- topic_distribution_plot(migration_yearly_distribution)
