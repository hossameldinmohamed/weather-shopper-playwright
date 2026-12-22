# The test suite in a container: the same browsers and system libraries on every machine.
# The tag must match the @playwright/test version in package.json.
FROM mcr.microsoft.com/playwright:v1.66.1-noble

WORKDIR /app
RUN chown pwuser:pwuser /app

# Dependencies first: this layer is reused as long as package*.json do not change.
COPY --chown=pwuser:pwuser package.json package-lock.json ./
RUN npm ci

COPY --chown=pwuser:pwuser . .

# The browsers run as the image's unprivileged user, with their sandbox on.
USER pwuser
ENV CI=true

CMD ["npx", "playwright", "test"]
