
const WIKIS = {
    gg: {
        name: "Plants vs. Zombies Wiki (wiki.gg)",
        api: "https://plantsvszombies.wiki.gg/api.php",
        base: "https://plantsvszombies.wiki.gg/wiki/"
    },

    fandom: {
        name: "PvZ Character Creator Wiki (Fandom)",
        api: "https://pvzcc.fandom.com/api.php",
        base: "https://pvzcc.fandom.com/wiki/"
    }
};

const result = document.getElementById("article-result");

const buttons = {
    all: document.getElementById("random-all"),
    gg: document.getElementById("random-gg"),
    fandom: document.getElementById("random-fandom")
};

async function getRandomArticle(source) {
    const wiki = WIKIS[source];

    result.innerHTML = `
        <h3>Buscando artículo...</h3>
        <p>Consultando ${wiki.name}.</p>
    `;

    try {
        const randomUrl = new URL(wiki.api);

        randomUrl.search = new URLSearchParams({
            action: "query",
            list: "random",
            rnnamespace: "0",
            rnlimit: "1",
            format: "json",
            origin: "*"
        });

        const randomResponse = await fetch(randomUrl);
        if (!randomResponse.ok) {
            throw new Error("No se pudo consultar la wiki.");
        }

        const randomData = await randomResponse.json();
        const article = randomData.query.random[0];

        const articleUrl = new URL(wiki.api);

        articleUrl.search = new URLSearchParams({
            action: "parse",
            page: article.title,
            prop: "text",
            format: "json",
            origin: "*"
        });

        const articleResponse = await fetch(articleUrl);
        if (!articleResponse.ok) {
            throw new Error("No se pudo cargar el artículo.");
        }

        const articleData = await articleResponse.json();

        if (!articleData.parse) {
            throw new Error("El artículo no está disponible.");
        }

        displayArticle(
            articleData.parse.title,
            articleData.parse.text["*"],
            wiki
        );

    } catch (error) {
        result.innerHTML = `
            <h3>No se pudo cargar el artículo</h3>
            <p>${error.message}</p>
            <p>
                Puede que la wiki no permita consultas desde
                el navegador o que exista un problema de conexión.
            </p>
            <a href="${wiki.base}" target="_blank"
               rel="noopener noreferrer">
               Visitar la wiki original
            </a>
        `;
    }
}

function displayArticle(title, html, wiki) {
    const sourceUrl = wiki.base +
        encodeURIComponent(title.replace(/ /g, "_"));

    const parser = new DOMParser();
    const documentCopy = parser.parseFromString(html, "text/html");

    // Eliminar elementos que no deben ejecutarse.
    documentCopy.querySelectorAll(
        "script, iframe, object, embed, form"
    ).forEach(element => element.remove());

    // Limpiar atributos peligrosos.
    documentCopy.querySelectorAll("*").forEach(element => {
        [...element.attributes].forEach(attribute => {
            const name = attribute.name.toLowerCase();
            const value = attribute.value.trim().toLowerCase();

            if (name.startsWith("on")) {
                element.removeAttribute(attribute.name);
            }

            if (
                (name === "href" || name === "src") &&
                value.startsWith("javascript:")
            ) {
                element.removeAttribute(attribute.name);
            }
        });
    });

    // Preparar enlaces externos.
    documentCopy.querySelectorAll("a").forEach(link => {
        link.setAttribute("target", "_blank");
        link.setAttribute("rel", "noopener noreferrer");
    });

    result.replaceChildren();

    const heading = document.createElement("h2");
    heading.textContent = title;

    const source = document.createElement("p");
    source.textContent = "Fuente: " + wiki.name;

    const content = document.createElement("div");
    content.className = "wiki-article";
    content.append(...documentCopy.body.childNodes);

    const originalLink = document.createElement("a");
    originalLink.href = sourceUrl;
    originalLink.target = "_blank";
    originalLink.rel = "noopener noreferrer";
    originalLink.textContent = "Consultar artículo original";

    result.append(heading, source, content, originalLink);
}

// Botón que elige entre ambas wikis.
buttons.all.addEventListener("click", () => {
    const source = Math.random() < 0.5 ? "gg" : "fandom";
    getRandomArticle(source);
});

// Botón exclusivo de wiki.gg.
buttons.gg.addEventListener("click", () => {
    getRandomArticle("gg");
});

// Botón exclusivo de Fandom.
buttons.fandom.addEventListener("click", () => {
    getRandomArticle("fandom");
});
