;(() => {
  const file = location.protocol === 'file:'
  const embedded = file && !!window.webkit?.messageHandlers?.themisto
  if (!embedded) return
  const panel = document.querySelector('#startup')
  const message = document.querySelector('#startupText')
  const actions = document.querySelector('#recovery')
  const help = document.querySelector('#launchHelp')
  const retry = document.querySelector('#tryAgain')
  let timer
  function fail(reason) {
    clearTimeout(timer)
    if (panel.hidden) return
    message.textContent = reason
    actions.hidden = retry.hidden = false
    help.hidden = embedded
  }
  window.themistoStartup = {fail, ready() { clearTimeout(timer); panel.hidden = true }}
  message.textContent = 'Opening your dashboard…'
  actions.hidden = help.hidden = true
  retry.addEventListener('click', () => location.reload())
  timer = setTimeout(() => fail('Themisto took too long to respond. Try again or reopen the app.'), 12000)
  const script = document.createElement('script')
  script.src = './themisto.js'
  script.onerror = () => fail('The dashboard files couldn’t load. Reopen Themisto from Applications.')
  document.head.append(script)
})()
