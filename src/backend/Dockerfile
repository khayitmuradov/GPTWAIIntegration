# ---- Build stage ----
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /app

# Restore as a separate, cacheable layer: copy only the project file first.
COPY ["GPTW.Plus.Api.csproj", "./"]
RUN dotnet restore "GPTW.Plus.Api.csproj"

# Copy the rest of the source and publish in Release.
COPY . .
RUN dotnet publish "GPTW.Plus.Api.csproj" -c Release -o /app/publish /p:UseAppHost=false

# ---- Runtime stage ----
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish .

EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080
ENV ASPNETCORE_ENVIRONMENT=Production

ENTRYPOINT ["dotnet", "GPTW.Plus.Api.dll"]
