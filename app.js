
const CATALOG_URL = "./articles/catalog.json";

const WIKIS = {
  gg: {
    name: "Plants vs. Zombies Wiki",
    api: "https://plantsvszombies.wiki.gg/api.php",
    base: "https://plantsvszombies.wiki.gg",
    source: "wiki.gg"
  },
  fandom: {
    name: "PvZ Character Creator Wiki",
    api: "https://pvzcc.fandom.com/api.php",
    base: "https://pvzcc.fandom.com",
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

// Convierte las rutas de imágenes en direcciones completas,
// elimina enlaces del contenido y limpia elementos peligrosos.
function cleanHTML(html, baseUrl) {
  const parsed = new DOMParser().parseFromString(
    html,
    "text/html"
  );

  parsed.querySelectorAll(
    "script, iframe, object, embed, form, input, button, link, meta"
  ).forEach(element => element.remove());

  // Recuperar imágenes que utilizan carga diferida.
  parsed.querySelectorAll("img").forEach(img => {
    const possibleSources = [
      img.getAttribute("data-src"),
      img.getAttribute("data-original"),
      img.getAttribute("data-lazy-src"),
      img.getAttribute("src")
    ];

    let validSource = "";

    for (const source of possibleSources) {
      if (!source || source.startsWith("data:")) continue;

      try {
        const url = new URL(source, baseUrl);

        if (url.protocol === "https:" || url.protocol === "http:") {
          validSource = url.href;
          break;
        }
      } catch (error) {
        continue;
      }
    }

    if (validSource) {
      img.setAttribute("src", validSource);
      img.setAttribute("loading", "lazy");
      img.setAttribute("decoding", "async");
      img.removeAttribute("srcset");
      img.removeAttribute("data-src");
      img.removeAttribute("data-original");
      img.removeAttribute("data-lazy-src");
    } else {
      img.remove();
    }
  });

  // Quitar todos los hipervínculos y conservar sus textos e imágenes.
  parsed.querySelectorAll("a").forEach(link => {
    link.replaceWith(...Array.from(link.childNodes));
  });

  // Eliminar atributos peligrosos y los que permiten navegación.
  const allowedAttributes = [
    "class",
    "alt",
    "title",
    "width",
    "height",
    "colspan",
    "rowspan",
    "scope",
    "lang",
    "dir",
    "src",
    "loading",
    "decoding"
  ];

  parsed.body.querySelectorAll("*").forEach(element => {
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();

      if (
        name.startsWith("on") ||
        name.startsWith("data-") ||
        name === "style" ||
        name === "href" ||
        name === "srcset" ||
        !allowedAttributes.includes(name)
      ) {
        element.removeAttribute(attribute.name);
      }
    }

    // Las imágenes solo pueden cargar recursos HTTP o HTTPS.
    if (element.tagName === "IMG") {
      const src = element.getAttribute("src");

      if (
        !src ||
        (!src.startsWith("https://") && !src.startsWith("http://"))
      ) {
        element.remove();
      }
    }
  });

  return parsed.body.innerHTML;
}

function getWikiBase(source) {
  const normalized = String(source || "").toLowerCase();

  if (normalized.includes("fandom")) {
    return WIKIS.fandom.base;
  }

  return WIKIS.gg.base;
}

function showArticle(article, baseUrl = getWikiBase(article.source)) {
  result.innerHTML = "";

  const heading = document.createElement("h2");
  heading.textContent = article.title || "Artículo sin título";
  result.appendChild(heading);

  const content = document.createElement("div");
  content.className = "article-content";

  content.innerHTML = cleanHTML(
    article.contentHtml || "",
    baseUrl
  );

  result.appendChild(content);

  // La referencia original es el único enlace externo del artículo.
  if (article.originalUrl) {
    const source = document.createElement("p");
    source.className = "article-source";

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

  if (!randomResponse.ok) {
    throw new Error("Error al buscar artículo.");
  }

  const randomData = await randomResponse.json();
  const page = randomData.query?.random?.[0];

  if (!page) {
    throw new Error("No se encontró ningún artículo.");
  }

  const articleURL = new URL(wiki.api);

  articleURL.search = new URLSearchParams({
    action: "parse",
    page: page.title,
    prop: "text|displaytitle",
    format: "json",
    origin: "*"
  });

  const articleResponse = await fetch(articleURL);

  if (!articleResponse.ok) {
    throw new Error("Error al cargar artículo.");
  }

  const articleData = await articleResponse.json();

  if (!articleData.parse) {
    throw new Error("El artículo no está disponible.");
  }

  const originalUrl = wiki.base +
    "/wiki/" +
    encodeURIComponent(page.title.replace(/ /g, "_"));

  showArticle({
    title: articleData.parse.title,
    source: wiki.source,
    contentHtml: articleData.parse.text["*"],
    originalUrl
  }, wiki.base);
}

async function getRandomArticle(source) {
  showMessage(
    "Buscando artículo...",
    "Espera un momento."
  );

  try {
    await loadCatalog();

    let available = catalog;

    if (source !== "all") {
      available = catalog.filter(article =>
        String(article.source || "")
          .toLowerCase()
          .includes(source)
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

    if (!wiki) {
      throw new Error("Fuente desconocida.");
    }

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

    if (!response.ok) {
      throw new Error("No se encontró el archivo.");
    }

    const article = await response.json();
    showArticle(article, WIKIS.gg.base);

  } catch (error) {
    showMessage(
      "ERROR",
      "No se pudo cargar el artículo de prueba."
    );
  }
}

loadCatalog();
loadErrorTest();
