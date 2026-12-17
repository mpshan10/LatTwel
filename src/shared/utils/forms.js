export const field = (event,handler) => {
  event.preventDefault()
  handler(new FormData(event.currentTarget))
}
