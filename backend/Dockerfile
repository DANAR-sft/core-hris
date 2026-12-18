
# ==========================================
# Stage 1: Build & Publish
# ==========================================
FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build

WORKDIR /src

# Copy project file terlebih dahulu untuk caching
COPY CoreHris.API/CoreHris.API.csproj CoreHris.API/

# Restore dependencies
RUN dotnet restore CoreHris.API/CoreHris.API.csproj

# Copy seluruh source code
COPY CoreHris.API/ CoreHris.API/

# Publish Release
RUN dotnet publish CoreHris.API/CoreHris.API.csproj \
    -c Release \
    -o /app/publish \
    --no-restore \
    /p:UseAppHost=false


# ==========================================
# Stage 2: Production Runtime
# ==========================================
FROM mcr.microsoft.com/dotnet/aspnet:11.0 AS runtime

WORKDIR /app

# Configure timezone dan environment
ENV TZ=Etc/UTC \
    ASPNETCORE_ENVIRONMENT=Production

# Install timezone database
RUN DEBIAN_FRONTEND=noninteractive apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends tzdata \
    && rm -rf /var/lib/apt/lists/*

# Copy hasil publish
COPY --from=build /app/publish .

# Gunakan non-root user
USER $APP_UID

# Default container port
EXPOSE 8080

# Support dynamic port dari Render
CMD ["sh", "-c", "exec dotnet CoreHris.API.dll --urls http://0.0.0.0:${PORT:-8080}"]
