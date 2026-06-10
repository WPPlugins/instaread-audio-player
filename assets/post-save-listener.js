/**
 * post-save-listener.js
 *
 * Client-side script to handle post save/publish and trigger the Instaread API.
 */

(function () {
    // Ensure wp.data is available
    if (!window.wp || !window.wp.data) {
        return;
    }

    const { select, subscribe } = wp.data;
    const { getCurrentPost, isSavingPost, isAutosavingPost } = select('core/editor');

    // Config injected from PHP
    const config = window.InstareadPostSaveData;
    if (!config) {
        return;
    }

    // Debug logging — only active when WP_DEBUG is true (passed from PHP via config.debug)
    const debugLog = config.debug ? console.log.bind(console, '[Instaread]') : function () {};

    let isSaving = false;
    let wasPublished = false;

    // Helper to generate HMAC-SHA256 signature
    async function generateHMAC(message, secret) {
        const encoder = new TextEncoder();
        const keyData = encoder.encode(secret);
        const msgData = encoder.encode(message);

        const cryptoKey = await window.crypto.subtle.importKey(
            'raw',
            keyData,
            { name: 'HMAC', hash: 'SHA-256' },
            false,
            ['sign']
        );

        const signatureBuffer = await window.crypto.subtle.sign(
            'HMAC',
            cryptoKey,
            msgData
        );

        const hashArray = Array.from(new Uint8Array(signatureBuffer));
        const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        return hashHex;
    }

    // Convert HTML content to plain text parts separated by ▮
    function extractTextContent(htmlContent) {
        // Create a temporary element to parse the HTML
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = htmlContent;

        // Find block-level elements
        const elements = tempDiv.querySelectorAll('p, blockquote, ul, ol, li, h1, h2, h3, h4, h5, h6, div');
        let parts = [];

        if (elements.length > 0) {
            elements.forEach(el => {
                const text = el.textContent.trim();
                // Avoid adding empty parts or elements inside other block elements we just processed
                if (text && el.parentElement === tempDiv) {
                    parts.push(text);
                } else if (text && el.tagName === 'P') {
                    parts.push(text);
                } else if (text && el.tagName === 'LI') {
                    parts.push(text);
                } else if (text && el.tagName.match(/^H[1-6]$/)) {
                    parts.push(text);
                }
            });

            // If we didn't get parts via block elements, just use the whole text
            if (parts.length === 0 && tempDiv.textContent.trim()) {
                parts.push(tempDiv.textContent.trim());
            }
        } else {
            // Fallback for purely text content or without wrapped blocks
            const text = tempDiv.textContent.trim();
            if (text) parts.push(text);
        }

        // We want to approximate the PHP parsing `preg_split('/<\/p>|<br\s*\/?>|<\/div>/i', ...)`
        // A simpler regex approach for client-side HTML to plain text blocks:
        const cleanHtml = htmlContent.replace(/<!--.*?-->/g, ''); // strip comments
        const regexParts = cleanHtml.split(/<\/p>|<br\s*\/?>|<\/div>|<\/li>|<\/h[1-6]>/i);

        let plainParts = [];
        regexParts.forEach(p => {
            // strip remaining HTML tags
            let text = p.replace(/<[^>]*>?/gm, '').trim();
            if (text) {
                plainParts.push(text);
            }
        });

        return plainParts.join('▮');
    }

    // Subscribe to Gutenberg store changes
    const unsubscribe = subscribe(async () => {
        const saving = isSavingPost();
        const autosaving = isAutosavingPost();

        // Detect transition from not saving to saving
        if (saving && !autosaving) {
            if (!isSaving) {
                const currentPost = getCurrentPost();
                wasPublished = (currentPost && currentPost.status === 'publish');
            }
            isSaving = true;
        } else if (isSaving && !saving && !autosaving) {
            isSaving = false;

            // Wait a tick for post data to fully update in store
            setTimeout(async () => {
                const post = getCurrentPost();

                // Only process published posts
                if (!post || post.status !== 'publish' || post.type !== 'post') {
                    return;
                }

                // If it wasn't published before this save, it's a first-time publish; do not send payload
                if (!wasPublished) {
                    debugLog('First-time publish detected. Skipping payload.');
                    return;
                }

                debugLog('Post updated. Preparing payload...');

                const title = post.title;
                const authorId = post.author;
                let authorName = authorId.toString(); // Fallback

                // Try to get author name from WP data
                try {
                    const authors = wp.data.select('core').getUsers({ who: 'authors' });
                    if (authors) {
                        const author = authors.find(u => u.id === authorId);
                        if (author) authorName = author.name;
                    }
                } catch (e) { }

                const publishedTime = new Date(post.date_gmt + 'Z').toISOString();
                const articleUrl = (post.link || '').replace(/\/$/, '');
                const rawContent = post.content || '';
                const articleContent = extractTextContent(rawContent);

                // Image URL
                let imageUrl = '';
                if (post.featured_media) {
                    try {
                        const media = wp.data.select('core').getMedia(post.featured_media);
                        if (media && media.source_url) {
                            imageUrl = media.source_url;
                        }
                    } catch (e) { }
                }

                // Prepare payload base
                const payload = {
                    title: title,
                    PUBLISHED_TIME: publishedTime,
                    author: authorName,
                    imageUrl: imageUrl,
                    articleContent: articleContent,
                    articleUrl: articleUrl,
                    partner: config.partner,
                    publication: config.publication,
                };

                const timestamp = new Date().toISOString();
                const message = `${config.publication}|${articleUrl}|${timestamp}`;

                try {
                    const hash = await generateHMAC(message, config.secret);

                    payload._timestamp = timestamp;
                    payload._hash = hash;

                    debugLog('Payload:', payload);

                    // Execute fetch request
                    const response = await fetch(config.apiUrl, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify(payload)
                    });

                    debugLog('API response: HTTP', response.status, 'for post', post.id);
                } catch (err) {
                    debugLog('Error sending API request:', err);
                }

            }, 500); // 500ms delay to ensure store is completely updated
        }
    });

})();
