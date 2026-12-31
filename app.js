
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

    catalog = Array.isArray(data.articles)
      ? data.articles
      : [];

    catalog = catalog.filter(article =>
      article.id !== "error" &&
      article.source !== "easter-egg"
    );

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

// Convierte una dirección de imagen en una URL válida.
function resolveImageURL(source, baseUrl) {
  if (!source || typeof source !== "string") return "";

  source = source.trim();

  if (
    !source ||
    source.startsWith("data:") ||
    source.startsWith("blob:") ||
    source.startsWith("javascript:")
  ) {
    return "";
  }

  try {
    const url = new URL(source, baseUrl);

    if (
      url.protocol !== "https:" &&
      url.protocol !== "http:"
    ) {
      return "";
    }

    return url.href;

  } catch (error) {
    return "";
  }
}

// Procesa las diferentes variantes de srcset.
function cleanSrcset(srcset, baseUrl) {
  if (!srcset || typeof srcset !== "string") return "";

  const candidates = [];

  for (const item of srcset.split(",")) {
    const parts = item.trim().split(/\s+/);

    if (!parts[0]) continue;

    const url = resolveImageURL(parts[0], baseUrl);

    if (!url) continue;

    const descriptor = parts[1] || "";

    if (
      descriptor &&
      !/^\d+(\.\d+)?[wx]$/.test(descriptor)
    ) {
      continue;
    }

    candidates.push({
      url,
      descriptor
    });
  }

  return candidates
    .map(item =>
      item.url +
      (item.descriptor ? " " + item.descriptor : "")
    )
    .join(", ");
}

// Obtiene la dirección más útil de srcset.
function bestSrcsetURL(srcset, baseUrl) {
  const cleaned = cleanSrcset(srcset, baseUrl);

  if (!cleaned) return "";

  const candidates = cleaned.split(",").map(item => {
    const parts = item.trim().split(/\s+/);

    return {
      url: parts[0],
      descriptor: parts[1] || "",
      weight: parseFloat(parts[1]) || 1
    };
  });

  candidates.sort((a, b) => b.weight - a.weight);

  return candidates[0]?.url || "";
}

// Conserva únicamente propiedades CSS permitidas.
function cleanStyle(styleText, baseUrl) {
  if (!styleText) return "";

  const temporary = document.createElement("div");
  temporary.style.cssText = styleText;

  const allowedProperties = [
    "color",
    "background-color",
    "background-image",
    "display",
    "position",
    "width",
    "height",
    "min-width",
    "max-width",
    "min-height",
    "max-height",
    "margin",
    "margin-top",
    "margin-right",
    "margin-bottom",
    "margin-left",
    "padding",
    "padding-top",
    "padding-right",
    "padding-bottom",
    "padding-left",
    "border",
    "border-color",
    "border-width",
    "border-style",
    "border-radius",
    "text-align",
    "vertical-align",
    "font-size",
    "font-weight",
    "font-style",
    "font-family",
    "line-height",
    "text-decoration",
    "white-space",
    "overflow",
    "overflow-x",
    "overflow-y",
    "object-fit",
    "object-position",
    "float",
    "clear",
    "flex",
    "flex-direction",
    "flex-wrap",
    "align-items",
    "justify-content",
    "gap",
    "grid-template-columns",
    "box-sizing"
  ];

  const output = document.createElement("div");

  for (let i = 0; i < temporary.style.length; i++) {
    const property = temporary.style[i].toLowerCase();

    if (!allowedProperties.includes(property)) continue;

    let value = temporary.style
      .getPropertyValue(property)
      .trim();

    if (
      /expression\s*\(|javascript:|vbscript:|@import|behavior\s*:|-moz-binding/i.test(value)
    ) {
      continue;
    }

    if (property === "background-image") {
      let invalid = false;

      value = value.replace(
        /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi,
        (match, doubleQuoted, singleQuoted, unquoted) => {
          const raw = doubleQuoted || singleQuoted || unquoted;
          const url = resolveImageURL(raw.trim(), baseUrl);

          if (!url) {
            invalid = true;
            return "";
          }

          return 'url("' + url.replace(/["\\]/g, "\\$&") + '")';
        }
      );

      if (invalid) continue;

      if (
        !value ||
        (
          !/url\(/i.test(value) &&
          !/^(none|linear-gradient|radial-gradient|repeating-linear-gradient|repeating-radial-gradient)/i.test(value)
        )
      ) {
        continue;
      }

    } else if (/url\s*\(/i.test(value)) {
      continue;
    }

    output.style.setProperty(property, value);
  }

  return output.getAttribute("style") || "";
}

// Limpia el HTML y recupera las imágenes.
function cleanHTML(html, baseUrl) {
  const parsed = new DOMParser().parseFromString(
    html,
    "text/html"
  );

  parsed.querySelectorAll(
    "script, iframe, object, embed, form, input, button, link, meta, style"
  ).forEach(element => element.remove());

  // Procesar las fuentes de imágenes.
  parsed.querySelectorAll("picture source").forEach(source => {
    const originalSrcset =
      source.getAttribute("data-srcset") ||
      source.getAttribute("srcset") ||
      "";

    const cleaned = cleanSrcset(originalSrcset, baseUrl);

    if (cleaned) {
      source.setAttribute("srcset", cleaned);
    } else {
      source.remove();
    }

    source.removeAttribute("data-srcset");
    source.removeAttribute("src");
  });

  // Procesar todas las imágenes.
  parsed.querySelectorAll("img").forEach(img => {
    const possibleSources = [
      img.getAttribute("data-src"),
      img.getAttribute("data-original"),
      img.getAttribute("data-lazy-src"),
      img.getAttribute("data-url"),
      img.getAttribute("src")
    ];

    let validSource = "";

    for (const source of possibleSources) {
      validSource = resolveImageURL(source, baseUrl);

      if (validSource) break;
    }

    const originalSrcset =
      img.getAttribute("data-srcset") ||
      img.getAttribute("srcset") ||
      "";

    const cleanedSrcset = cleanSrcset(
      originalSrcset,
      baseUrl
    );

    const picture = img.closest("picture");

    const pictureHasSource = picture
      ? Array.from(picture.querySelectorAll("source"))
          .some(source =>
            Boolean(source.getAttribute("srcset"))
          )
      : false;

    if (!validSource && cleanedSrcset) {
      validSource = bestSrcsetURL(
        cleanedSrcset,
        baseUrl
      );
    }

    if (!validSource && !pictureHasSource) {
      img.remove();
      return;
    }

    if (validSource) {
      img.setAttribute("src", validSource);
    }

    if (cleanedSrcset) {
      img.setAttribute("srcset", cleanedSrcset);
    }

    // NUEVO: evita enviar la página de origen como referente.
    img.setAttribute("referrerpolicy", "no-referrer");

    img.setAttribute("loading", "lazy");
    img.setAttribute("decoding", "async");

    [
      "data-src",
      "data-original",
      "data-lazy-src",
      "data-url",
      "data-srcset"
    ].forEach(attribute =>
      img.removeAttribute(attribute)
    );
  });

  // Quitar enlaces conservando sus textos e imágenes.
  parsed.querySelectorAll("a").forEach(link => {
    link.replaceWith(...Array.from(link.childNodes));
  });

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
    "srcset",
    "sizes",
    "loading",
    "decoding",
    "referrerpolicy",
    "style",
    "media",
    "type"
  ];

  parsed.body.querySelectorAll("*").forEach(element => {
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();

      if (
        name.startsWith("on") ||
        name.startsWith("data-") ||
        name === "href" ||
        name === "srcdoc" ||
        !allowedAttributes.includes(name)
      ) {
        element.removeAttribute(attribute.name);
      }
    }

    if (element.hasAttribute("style")) {
      const cleanedStyle = cleanStyle(
        element.getAttribute("style"),
        baseUrl
      );

      if (cleanedStyle) {
        element.setAttribute("style", cleanedStyle);
      } else {
        element.removeAttribute("style");
      }
    }

    if (element.tagName === "IMG") {
      const src = element.getAttribute("src");

      if (src) {
        const valid = resolveImageURL(src, baseUrl);

        if (valid) {
          element.setAttribute("src", valid);
        } else {
          element.remove();
        }
      }

      // Reforzar la política para todas las imágenes.
      element.setAttribute("referrerpolicy", "no-referrer");
    }

    if (element.tagName === "SOURCE") {
      const srcset = cleanSrcset(
        element.getAttribute("srcset"),
        baseUrl
      );

      if (srcset) {
        element.setAttribute("srcset", srcset);
      } else {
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

function showArticle(
  article,
  baseUrl = getWikiBase(article.source)
) {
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

  // Referencia original.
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

// Obtiene un artículo aleatorio de una wiki.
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

  return {
    title: articleData.parse.title,
    source: wiki.source,
    contentHtml: articleData.parse.text["*"],
    originalUrl
  };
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

    // Primero buscar artículos almacenados localmente.
    if (available.length > 0) {
      const article = available[
        Math.floor(Math.random() * available.length)
      ];

      showLocalArticle(article);
      return;
    }

    // Consultar las APIs si no hay artículos locales.
    if (source === "all") {
      const results = await Promise.allSettled([
        getRandomFromWiki(WIKIS.gg),
        getRandomFromWiki(WIKIS.fandom)
      ]);

      const articles = results
        .filter(item => item.status === "fulfilled")
        .map(item => item.value);

      if (articles.length === 0) {
        throw new Error(
          "Ninguna wiki pudo proporcionar un artículo."
        );
      }

      const selected = articles[
        Math.floor(Math.random() * articles.length)
      ];

      showArticle(
        selected,
        getWikiBase(selected.source)
      );

      return;
    }

    const wiki = WIKIS[source];

    if (!wiki) {
      throw new Error("Fuente desconocida.");
    }

    const article = await getRandomFromWiki(wiki);

    showArticle(article, wiki.base);

  } catch (error) {
    console.error(error);

    showMessage(
      "No se pudo cargar el artículo",
      "Puede que la wiki no permita la conexión o que haya un problema de internet. Inténtalo de nuevo."
    );
  }
}

// Botones aleatorios.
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
  const params = new URLSearchParams(
    window.location.search
  );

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
