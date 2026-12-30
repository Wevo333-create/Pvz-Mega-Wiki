
const CATALOG_URL = "./articles/catalog.json";

const WIKIS = {
  gg: {
    name: "Plants vs. Zombies Wiki",
    api: "https://plantsvszombies.wiki.gg/api.php",
    source: "wiki.gg"
  },
  fandom: {
    name: "PvZ Character Creator Wiki",
    api: "https://pvzcc.fandom.com/api.php",
    source: "fandom"
  }
};

const result = document.getElementById("article-result");

const buttons = {
  all: document.getElementById("random-all"),
  gg: document.getElementById("random-gg"),
  fandom: document.getElementById("random-fandom")
};

let catalog = [];

async function loadCatalog() {
  try {
    const response = await fetch(CATALOG_URL);

    if (!response.ok) {
      throw new Error("No se pudo cargar el catálogo.");
    }

    const data = await response.json();
    catalog = Array.isArray(data.articles) ? data.articles : [];
  } catch (error) {
    console.warn("Catálogo no disponible:", error);
    catalog = [];
  }
}

function showMessage(title, message) {
  result.innerHTML = "";

  const heading = document.createElement("h3");
  heading.textContent = title;

  const paragraph = document.createElement("p");
  paragraph.textContent = message;

  result.append(heading, paragraph);
}

function cleanHTML(html) {
  const documentHTML = new DOMParser().parseFromString(
    html,
    "text/html"
  );

  documentHTML.querySelectorAll(
    "script, iframe, object, embed, form"
  ).forEach(element => element.remove());

  documentHTML.querySelectorAll("*").forEach(element => {
    [...element.attributes].forEach(attribute => {
      if (attribute.name.toLowerCase().startsWith("on")) {
        element.removeAttribute(attribute.name);
      }
    });
  });

  return documentHTML.body.innerHTML;
}

function showArticle(article) {
  result.innerHTML = "";

  const heading = document.createElement("h2");
  heading.textContent = article.title || "Artículo sin título";
  result.appendChild(heading);

  const content = document.createElement("div");
  content.className = "article-content";
  content.innerHTML = cleanHTML(article.contentHtml || "");
  result.appendChild(content);

  if (article.originalUrl) {
    const source = document.createElement("p");
    const link = document.createElement("a");

    link.href = article.originalUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Consultar artículo original";

    source.appendChild(link);
    result.appendChild(source);
  }
}

async function showLocalArticle(article) {
  showArticle(article);
}

async function getRandomFromWiki(wiki) {
  const randomURL = new URL(wiki.api);

  randomURL.search = new URLSearchParams({
    action: "query",
    list: "random",
    rnnamespace: "0",
    rnlimit: "1",
    format: "json",
    origin: "*"
  });

  const randomResponse = await fetch(randomURL);
  if (!randomResponse.ok) throw new Error("Error al buscar artículo.");

  const randomData = await randomResponse.json();
  const page = randomData.query?.random?.[0];

  if (!page) throw new Error("No se encontró ningún artículo.");

  const articleURL = new URL(wiki.api);

  articleURL.search = new URLSearchParams({
    action: "parse",
    page: page.title,
    prop: "text|displaytitle",
    format: "json",
    origin: "*"
  });

  const articleResponse = await fetch(articleURL);
  if (!articleResponse.ok) throw new Error("Error al cargar artículo.");

  const articleData = await articleResponse.json();

  if (!articleData.parse) {
    throw new Error("El artículo no está disponible.");
  }

  showArticle({
    title: articleData.parse.title,
    contentHtml: articleData.parse.text["*"],
    originalUrl: page.pageid
      ? wiki.api.replace("/api.php", "/wiki/") +
        encodeURIComponent(page.title.replace(/ /g, "_"))
      : ""
  });
}

async function getRandomArticle(source) {
  showMessage("Buscando artículo...", "Espera un momento.");

  try {
    await loadCatalog();

    let available = catalog;

    if (source !== "all") {
      available = catalog.filter(article =>
        String(article.source || "").toLowerCase().includes(source)
      );
    }

    if (available.length > 0) {
      const article = available[
        Math.floor(Math.random() * available.length)
      ];

      showLocalArticle(article);
      return;
    }

    const wiki = source === "all"
      ? (Math.random() < 0.5 ? WIKIS.gg : WIKIS.fandom)
      : WIKIS[source];

    await getRandomFromWiki(wiki);

  } catch (error) {
    console.error(error);

    showMessage(
      "No se pudo cargar el artículo",
      "Puede que la wiki no permita la conexión o que haya un problema de internet. Inténtalo de nuevo."
    );
  }
}

buttons.all?.addEventListener("click", () => {
  getRandomArticle("all");
});

buttons.gg?.addEventListener("click", () => {
  getRandomArticle("gg");
});

buttons.fandom?.addEventListener("click", () => {
  getRandomArticle("fandom");
});

// Artículo de prueba: abrir con ?article=error
async function loadErrorTest() {
  const params = new URLSearchParams(window.location.search);

  if (params.get("article") !== "error") return;

  try {
    const response = await fetch("./articles/error.json");
    if (!response.ok) throw new Error("No se encontró el archivo.");

    const article = await response.json();
    showArticle(article);
  } catch (error) {
    showMessage("ERROR", "No se pudo cargar el artículo de prueba.");
  }
}

loadCatalog();
loadErrorTest();
