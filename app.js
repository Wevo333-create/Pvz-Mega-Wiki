
const result = document.getElementById("article-result");

const buttons = {
    all: document.getElementById("random-all"),
    gg: document.getElementById("random-gg"),
    fandom: document.getElementById("random-fandom")
};

let catalog = [];

const WIKI_NAMES = {
    gg: "Plants vs. Zombies Wiki (wiki.gg)",
    fandom: "PvZ Character Creator Wiki (Fandom)"
};

async function loadCatalog() {
    try {
        const response = await fetch("articles/catalog.json");

        if (!response.ok) {
            throw new Error("No se pudo cargar el catálogo.");
        }

        const data = await response.json();
        catalog = Array.isArray(data.articles) ? data.articles : [];

    } catch (error) {
        console.error(error);
        catalog = [];
    }
}

function showMessage(title, message) {
    result.replaceChildren();

    const heading = document.createElement("h3");
    heading.textContent = title;

    const paragraph = document.createElement("p");
    paragraph.textContent = message;

    result.append(heading, paragraph);
}

function sanitizeArticle(html) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");

    doc.querySelectorAll(
        "script, iframe, object, embed, form, base, meta, link, svg"
    ).forEach(element => element.remove());

    doc.querySelectorAll("*").forEach(element => {
        [...element.attributes].forEach(attribute => {
            const name = attribute.name.toLowerCase();
            const value = attribute.value.trim();

            if (
                name.startsWith("on") ||
                name === "srcdoc" ||
                name === "srcset"
            ) {
                element.removeAttribute(attribute.name);
            }

            if (name === "style") {
                const style = value.toLowerCase();

                if (
                    style.includes("javascript:") ||
                    style.includes("expression(") ||
                    style.includes("@import") ||
                    style.includes("url(")
                ) {
                    element.removeAttribute("style");
                }
            }

            if (name === "href" || name === "src") {
                const lower = value.toLowerCase();

                if (
                    lower.startsWith("javascript:") ||
                    lower.startsWith("data:") ||
                    lower.startsWith("vbscript:")
                ) {
                    element.removeAttribute(attribute.name);
                }
            }
        });
    });

    return doc;
}

function findLocalArticle(title, source) {
    return catalog.find(article =>
        article.title?.toLowerCase() === title.toLowerCase() &&
        article.source === source
    );
}

function prepareLinks(doc) {
    doc.querySelectorAll("a[href]").forEach(link => {
        let url;

        try {
            url = new URL(link.getAttribute("href"), location.href);
        } catch {
            link.removeAttribute("href");
            return;
        }

        let source = null;

        if (url.hostname.endsWith("wiki.gg")) {
            source = "gg";
        } else if (url.hostname.endsWith("fandom.com")) {
            source = "fandom";
        }

        if (source) {
            const title = decodeURIComponent(
                url.pathname.split("/wiki/")[1] || ""
            ).replaceAll("_", " ");

            const localArticle = findLocalArticle(title, source);

            if (localArticle) {
                link.href = "?article=" +
                    encodeURIComponent(localArticle.id);
            } else {
                link.removeAttribute("href");
                link.title = "Este artículo todavía no está incorporado.";
                link.setAttribute("aria-disabled", "true");
            }
        } else if (url.origin !== location.origin) {
            link.target = "_blank";
            link.rel = "noopener noreferrer";
        }
    });
}

async function openArticle(id) {
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
        showMessage("Error", "El identificador del artículo no es válido.");
        return;
    }

    showMessage("Cargando artículo...", "Buscando contenido local.");

    try {
        const response = await fetch(
            "articles/" + encodeURIComponent(id) + ".json"
        );

        if (!response.ok) {
            throw new Error("No se encontró el archivo del artículo.");
        }

        const article = await response.json();

        if (!article.title || typeof article.contentHtml !== "string") {
            throw new Error("El archivo del artículo está incompleto.");
        }

        const doc = sanitizeArticle(article.contentHtml);
        prepareLinks(doc);

        result.replaceChildren();

        const heading = document.createElement("h2");
        heading.textContent = article.title;

        const content = document.createElement("div");
        content.className = "wiki-article";
        content.append(...doc.body.childNodes);

        result.append(heading, content);

        if (article.originalUrl) {
            const source = document.createElement("p");
            source.textContent = "Fuente original: ";

            const link = document.createElement("a");
            link.href = article.originalUrl;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = "Consultar artículo original";

            source.append(link);
            result.append(source);
        }

    } catch (error) {
        showMessage("No se pudo cargar el artículo", error.message);
    }
}

function getRandomArticle(source) {
    const available = catalog.filter(article =>
        article.source === source ||
        source === "all" && (
            article.source === "gg" ||
            article.source === "fandom"
        )
    );

    if (available.length === 0) {
        showMessage(
            "Todavía no hay artículos",
            "El catálogo está vacío. Los artículos se incorporarán cuando estén preparados."
        );
        return;
    }

    const selected =
        available[Math.floor(Math.random() * available.length)];

    location.href = "?article=" + encodeURIComponent(selected.id);
}

if (buttons.all) {
    buttons.all.addEventListener("click", () =>
        getRandomArticle("all")
    );
}

if (buttons.gg) {
    buttons.gg.addEventListener("click", () =>
        getRandomArticle("gg")
    );
}

if (buttons.fandom) {
    buttons.fandom.addEventListener("click", () =>
        getRandomArticle("fandom")
    );
}

async function startWiki() {
    await loadCatalog();

    const params = new URLSearchParams(location.search);
    const articleId = params.get("article");

    if (articleId) {
        await openArticle(articleId);
    } else {
        showMessage(
            "Bienvenido a PvZ Mega Wiki",
            "La enciclopedia está en construcción. Próximamente habrá artículos disponibles."
        );
    }
}

startWiki();
