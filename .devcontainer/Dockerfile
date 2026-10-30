# Pinned build environment (spec §14.3). Update versions only via an ADR.
FROM mcr.microsoft.com/devcontainers/base:ubuntu-24.04
ARG FOUNDRY_VERSION=v1.8.5
ARG NODE_MAJOR=22
USER vscode
RUN curl -sSfL https://foundry.paradigm.xyz | bash \
 && /home/vscode/.foundry/bin/foundryup --install ${FOUNDRY_VERSION}
ENV PATH="/home/vscode/.foundry/bin:${PATH}"
USER root
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-pip pipx \
 && rm -rf /var/lib/apt/lists/*
USER vscode
RUN pipx install slither-analyzer==0.11.3
ENV PATH="/home/vscode/.local/bin:${PATH}"
