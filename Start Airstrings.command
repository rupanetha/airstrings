#!/bin/zsh
cd "${0:A:h}"
if ! command -v node >/dev/null; then
  source "$HOME/.nvm/nvm.sh"
fi
npm start
