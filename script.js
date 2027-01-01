
const API_URL = "https://openlibrary.org";

const bookGrid = document.getElementById("bookGrid");
const favoriteGrid = document.getElementById("favoriteGrid");
const searchInput = document.getElementById("searchInput");
const searchForm = document.getElementById("searchForm");
const statusMessage = document.getElementById("statusMessage");
const resultsHeading = document.getElementById("resultsHeading");

const modal = document.getElementById("bookModal");
const modalDetails = document.getElementById("modalDetails");

const favoriteEmpty = document.getElementById("favoriteEmpty");
const recommendButton = document.getElementById("recommendButton");

let bookCache = new Map();


// SAFELY DISPLAY TEXT

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}


// FORMAT BOOK DATA

function formatBook(book) {
    return {
        key: book.key,
        title: book.title || "Untitled",
        author: book.author_name?.[0] || "Unknown Author",
        year: book.first_publish_year || "Not available",
        cover: book.cover_i || null,
        subjects: book.subject || []
    };
}


// GET BOOK COVER

function getCover(book) {
    if (book.cover) {
        return `https://covers.openlibrary.org/b/id/${book.cover}-M.jpg`;
    }

    return "";
}


// FETCH BOOKS FROM OPEN LIBRARY

async function fetchBooks(query) {
    statusMessage.textContent = "Searching the library...";
    bookGrid.innerHTML = "";

    try {
        const params = new URLSearchParams({
            q: query,
            limit: "24",
            fields: "key,title,author_name,first_publish_year,cover_i,subject"
        });

        const response = await fetch(
            `${API_URL}/search.json?${params}`
        );

        if (!response.ok) {
            throw new Error("Unable to connect to Open Library.");
        }

        const data = await response.json();

        const books = (data.docs || [])
            .filter(book => book.key && book.title)
            .map(formatBook);

        books.forEach(book => {
            bookCache.set(book.key, book);
        });

        displayBooks(books);

        statusMessage.textContent = books.length
            ? `Found ${books.length} books for you.`
            : "No books found. Try another search.";

    } catch (error) {
        console.error(error);

        statusMessage.textContent =
            "Unable to load books. Please check your internet connection and try again.";
    }
}


// CREATE BOOK CARDS

function createBookCard(book, isFavorite = false) {
    const card = document.createElement("div");
    card.className = "book-card";

    const cover = getCover(book);

    card.innerHTML = `
        <div class="cover-container">
            <img
                src="${cover || "https://placehold.co/300x420/f1eadb/17243b?text=Book"}
                "
                alt="${escapeHTML(book.title)} book cover"
                loading="lazy"
                onerror="this.onerror=null;this.src='https://placehold.co/300x420/f1eadb/17243b?text=Book';"
            >
        </div>

        <h3>${escapeHTML(book.title)}</h3>

        <p class="author">${escapeHTML(book.author)}</p>

        <p class="year">
            Published: ${escapeHTML(book.year)}
        </p>

        <div class="book-actions">
            <button
                class="details-btn"
                data-key="${escapeHTML(book.key)}"
            >
                Details
            </button>

            <button
                class="favorite-btn ${isFavorite ? "active" : ""}"
                data-key="${escapeHTML(book.key)}"
            >
                ${isFavorite ? "♥ Saved" : "♡ Save"}
            </button>
        </div>
    `;

    return card;
}


// DISPLAY SEARCH RESULTS

function displayBooks(books) {
    bookGrid.innerHTML = "";

    books.forEach(book => {
        bookGrid.appendChild(createBookCard(book));
    });
}


// SEARCH FORM

searchForm.addEventListener("submit", event => {
    event.preventDefault();

    const query = searchInput.value.trim();

    if (!query) return;

    resultsHeading.textContent = `Search Results: ${query}`;

    document.getElementById("explore").scrollIntoView({
        behavior: "smooth"
    });

    fetchBooks(query);
});


// GET FAVOURITES

function getFavorites() {
    try {
        const saved = JSON.parse(
            localStorage.getItem("bookBuddyFavorites") || "[]"
        );

        return Array.isArray(saved) ? saved : [];

    } catch (error) {
        console.error("Could not read favourites:", error);
        return [];
    }
}


// SAVE FAVOURITES

function saveFavorites(favorites) {
    try {
        localStorage.setItem(
            "bookBuddyFavorites",
            JSON.stringify(favorites)
        );

        return true;

    } catch (error) {
        console.error("Could not save favourites:", error);
        alert("Unable to save favourites in this browser.");
        return false;
    }
}


// TOGGLE FAVOURITES

function toggleFavorite(key) {
    const favorites = getFavorites();

    const existingIndex = favorites.findIndex(
        book => book.key === key
    );

    if (existingIndex !== -1) {
        favorites.splice(existingIndex, 1);

    } else {
        const book = bookCache.get(key);

        if (!book) return;

        favorites.push(book);
    }

    if (!saveFavorites(favorites)) return;

    displayFavorites();

    document.querySelectorAll(".favorite-btn").forEach(button => {
        if (button.dataset.key === key) {
            const saved = favorites.some(book => book.key === key);

            button.classList.toggle("active", saved);
            button.textContent = saved ? "♥ Saved" : "♡ Save";
        }
    });
}


// DISPLAY FAVOURITES

function displayFavorites() {
    const favorites = getFavorites();

    favoriteGrid.innerHTML = "";

    favoriteEmpty.style.display =
        favorites.length === 0 ? "block" : "none";

    favorites.forEach(book => {
        bookCache.set(book.key, book);

        favoriteGrid.appendChild(
            createBookCard(book, true)
        );
    });
}


// SHOW BOOK DETAILS

async function showBookDetails(key) {
    const book = bookCache.get(key);

    if (!book) return;

    modal.classList.add("show");
    modal.setAttribute("aria-hidden", "false");

    modalDetails.innerHTML = "<p>Loading book details...</p>";

    const cover = getCover(book);

    let description = "No description is available for this book.";

    try {
        const response = await fetch(
            `${API_URL}${book.key}.json`
        );

        if (response.ok) {
            const data = await response.json();

            if (data.description) {
                description =
                    typeof data.description === "string"
                        ? data.description
                        : data.description.value;
            }
        }

    } catch (error) {
        console.error("Could not load description:", error);
    }

    modalDetails.innerHTML = `
        <div class="modal-book">

            ${
                cover
                    ? `<img src="${cover}" alt="${escapeHTML(book.title)} cover">`
                    : `<div class="cover-placeholder">📚</div>`
            }

            <div>
                <h2>${escapeHTML(book.title)}</h2>

                <p>
                    <strong>Author:</strong>
                    ${escapeHTML(book.author)}
                </p>

                <p>
                    <strong>Published:</strong>
                    ${escapeHTML(book.year)}
                </p>
            </div>

        </div>

        <div class="modal-description">
            <h3>About this book</h3>
            <p>${escapeHTML(description)}</p>
        </div>

        <a
            href="https://openlibrary.org${escapeHTML(book.key)}"
            target="_blank"
            rel="noopener noreferrer"
            class="modal-link"
        >
            View on Open Library →
        </a>
    `;
}


// CLOSE MODAL

function closeModal() {
    modal.classList.remove("show");
    modal.setAttribute("aria-hidden", "true");
}

document.getElementById("closeModal").addEventListener(
    "click",
    closeModal
);

modal.addEventListener("click", event => {
    if (event.target === modal) {
        closeModal();
    }
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        closeModal();
    }
});


// HANDLE BOOK BUTTONS

document.addEventListener("click", event => {
    const detailsButton = event.target.closest(".details-btn");
    const favoriteButton = event.target.closest(".favorite-btn");

    if (detailsButton) {
        showBookDetails(detailsButton.dataset.key);
    }

    if (favoriteButton) {
        toggleFavorite(favoriteButton.dataset.key);
    }
});


// PERSONALIZED RECOMMENDATIONS

async function getRecommendations() {
    const genre = document.getElementById("genreSelect").value;

    const interests = document
        .getElementById("interestInput")
        .value.trim();

    recommendButton.disabled = true;
    recommendButton.textContent = "Finding your books...";

    try {
        const query = interests
            ? `${genre} ${interests}`
            : genre;

        const params = new URLSearchParams({
            q: query,
            limit: "40",
            fields: "key,title,author_name,first_publish_year,cover_i,subject"
        });

        const response = await fetch(
            `${API_URL}/search.json?${params}`
        );

        if (!response.ok) {
            throw new Error("Recommendation search failed.");
        }

        const data = await response.json();

        let books = (data.docs || [])
            .filter(book => book.key && book.title)
            .map(formatBook);

        const terms = [
            genre,
            ...interests.toLowerCase().split(/\s+/)
        ].filter(Boolean);

        books = books.map(book => {
            const searchableText = (
                book.title + " " +
                book.author + " " +
                book.subjects.join(" ")
            ).toLowerCase();

            let score = 0;

            terms.forEach(term => {
                if (searchableText.includes(term.toLowerCase())) {
                    score++;
                }
            });

            return { ...book, score };
        });

        books.sort((a, b) => b.score - a.score);

        books.forEach(book => {
            bookCache.set(book.key, book);
        });

        resultsHeading.textContent = "Recommended For You ✨";

        displayBooks(books.slice(0, 20));

        statusMessage.textContent = books.length
            ? "Recommendations based on your selected interests."
            : "No recommendations found. Try another genre.";

        document.getElementById("explore").scrollIntoView({
            behavior: "smooth"
        });

    } catch (error) {
        console.error(error);

        statusMessage.textContent =
            "Unable to generate recommendations. Please try again.";

    } finally {
        recommendButton.disabled = false;
        recommendButton.textContent = "✨ Get My Recommendations";
    }
}


// RECOMMENDATION BUTTON

recommendButton.addEventListener(
    "click",
    getRecommendations
);


// INITIALIZE WEBSITE

displayFavorites();
fetchBooks("popular fiction books");
