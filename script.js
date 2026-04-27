/**
 * @class Model
 *
 * Manages the data of the application.
 */
class Model {
  constructor() {
    this.todos = JSON.parse(localStorage.getItem('todos')) || []
  }

  bindTodoListChanged(callback) {
    this.onTodoListChanged = callback
  }

  _commit(todos) {
    this.onTodoListChanged(todos)
    localStorage.setItem('todos', JSON.stringify(todos))
  }

  addTodo(todoText) {
    const todo = {
      id: this.todos.length > 0 ? this.todos[this.todos.length - 1].id + 1 : 1,
      text: todoText,
      complete: false,
      createTime: this._getCurrentTimestamp(),
      endTime: null,
      color: this._generateRandomColor()
    }

    this.todos.push(todo)

    this._commit(this.todos)
  }

  _getCurrentTimestamp() {
    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')
    const hours = String(now.getHours()).padStart(2, '0')
    const minutes = String(now.getMinutes()).padStart(2, '0')
    const seconds = String(now.getSeconds()).padStart(2, '0')
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
  }

  _generateRandomColor() {
    const hue = Math.floor(Math.random() * 360)
    return `hsl(${hue}, 70%, 60%)`
  }

  editTodo(id, updatedText) {
    this.todos = this.todos.map(todo =>
      todo.id === id ? { ...todo, text: updatedText } : todo
    )

    this._commit(this.todos)
  }

  setEndTime(id, endTime) {
    this.todos = this.todos.map(todo =>
      todo.id === id ? { ...todo, endTime: endTime } : todo
    )

    this._commit(this.todos)
  }

  deleteTodo(id) {
    this.todos = this.todos.filter(todo => todo.id !== id)

    this._commit(this.todos)
  }

  toggleTodo(id) {
    this.todos = this.todos.map(todo =>
      todo.id === id ? { ...todo, complete: !todo.complete } : todo
    )

    this._commit(this.todos)
  }
}

/**
 * @class View
 *
 * Visual representation of the model.
 */
class View {
  constructor() {
    this.app = this.getElement('#root')
    
    // Initialize timeline components
    this._initTimeline()
    
    this.form = this.createElement('form')
    this.input = this.createElement('input')
    this.input.type = 'text'
    this.input.placeholder = 'Add todo'
    this.input.name = 'todo'
    this.submitButton = this.createElement('button')
    this.submitButton.textContent = 'Submit'
    this.form.append(this.input, this.submitButton)
    this.title = this.createElement('h1')
    this.title.textContent = 'Todos'
    this.todoList = this.createElement('ul', 'todo-list')
    this.app.append(this.timelineContainer, this.title, this.form, this.todoList)

    this._temporaryTodoText = ''
    this._initLocalListeners()
    this._initTimelineListeners()
  }

  _initTimeline() {
    // Create timeline container
    this.timelineContainer = this.createElement('div', 'timeline-container')
    
    // Create timeline main area (scrollable)
    this.timelineMain = this.createElement('div', 'timeline-main')
    this.timelineTrack = this.createElement('div', 'timeline-track')
    
    // Create todo bars container - put inside track so it scrolls with transform
    this.todoBarsContainer = this.createElement('div', 'todo-bars-container')
    this.timelineTrack.append(this.todoBarsContainer)
    
    this.timelineMain.append(this.timelineTrack)
    
    // Create timeline controls (zoom with mouse wheel only)
    this.timelineControls = this.createElement('div', 'timeline-controls')
    const zoomLabel = this.createElement('div', 'zoom-label')
    zoomLabel.textContent = '缩放'
    this.timelineControls.append(zoomLabel)
    
    // Create tooltip
    this.todoTooltip = this.createElement('div', 'todo-tooltip')
    this.todoTooltip.style.display = 'none'
    this.app.append(this.todoTooltip)
    
    this.timelineContainer.append(this.timelineMain, this.timelineControls)
    
    // Timeline state
    this.currentDate = new Date()
    this.zoomLevel = 60 // minutes per visible hour, default 60 (1:1 scale)
    this.scrollPosition = 0
    
    // Render initial timeline
    this._renderTimeline()
  }

  _renderTimeline() {
    // Clear existing timeline
    while (this.timelineTrack.firstChild) {
      this.timelineTrack.removeChild(this.timelineTrack.firstChild)
    }
    
    // Get today's date
    const today = new Date()
    const year = today.getFullYear()
    const month = today.getMonth()
    const day = today.getDate()
    
    // Create 24 hours of time markers
    for (let hour = 0; hour < 24; hour++) {
      // Create hour marker
      const hourMarker = this.createElement('div', 'hour-marker')
      hourMarker.style.left = `${hour * 60 * (60 / this.zoomLevel)}px`
      
      const hourLabel = this.createElement('div', 'hour-label')
      hourLabel.textContent = `${String(hour).padStart(2, '0')}:00`
      hourMarker.append(hourLabel)
      
      // Create half-hour markers only (simplified)
      if (hour < 23) {
        const halfHourMarker = this.createElement('div', 'half-hour-marker')
        halfHourMarker.style.left = `${(hour * 60 + 30) * (60 / this.zoomLevel)}px`
        this.timelineTrack.append(halfHourMarker)
      }
      
      this.timelineTrack.append(hourMarker)
    }
    
    // Set timeline track width
    this.timelineTrack.style.width = `${24 * 60 * (60 / this.zoomLevel)}px`
    
    // Update scroll position
    this._updateTrackPosition()
  }

  _updateTrackPosition() {
    // Instead of using scroll, use transform for smoother scrolling
    this.timelineTrack.style.transform = `translateX(-${this.scrollPosition}px)`
  }

  _initTimelineListeners() {
    // Mouse wheel for zoom (on controls area only)
    this.timelineControls.addEventListener('wheel', (event) => {
      event.preventDefault()
      if (event.deltaY < 0) {
        this._adjustZoom(0.8)
      } else {
        this._adjustZoom(1.25)
      }
    })
    
    // Mouse wheel for horizontal scroll (on timeline main area)
    this.timelineMain.addEventListener('wheel', (event) => {
      // Only handle scroll if not on controls area
      if (event.target === this.timelineControls || this.timelineControls.contains(event.target)) {
        return
      }
      
      event.preventDefault()
      
      // Calculate scroll amount based on wheel delta
      const scrollAmount = event.deltaY * 2
      const maxScroll = this.timelineTrack.scrollWidth - this.timelineMain.clientWidth
      
      this.scrollPosition = Math.max(0, Math.min(maxScroll, this.scrollPosition + scrollAmount))
      this._updateTrackPosition()
    })
    
    // Hover to show todo bars
    this.timelineMain.addEventListener('mouseenter', (event) => {
      // Don't show if hovering over controls
      if (event.target === this.timelineControls || this.timelineControls.contains(event.target)) {
        return
      }
      this.todoBarsContainer.style.opacity = '1'
    })
    
    this.timelineMain.addEventListener('mouseleave', (event) => {
      // Check if we're actually leaving the timeline main area
      const toElement = event.relatedTarget
      if (!this.timelineMain.contains(toElement)) {
        this.todoBarsContainer.style.opacity = '0'
        this._hideTooltip()
      }
    })
  }

  _adjustZoom(factor) {
    const oldZoomLevel = this.zoomLevel
    this.zoomLevel = Math.max(1, Math.min(120, this.zoomLevel * factor))
    
    // Adjust scroll position to keep the same center point
    const centerX = this.scrollPosition + this.timelineMain.clientWidth / 2
    const newCenterX = centerX * (oldZoomLevel / this.zoomLevel)
    this.scrollPosition = Math.max(0, newCenterX - this.timelineMain.clientWidth / 2)
    
    this._renderTimeline()
    this.renderTodoBars(this.modelTodos || [])
  }

  renderTodoBars(todos) {
    this.modelTodos = todos
    
    // Clear existing bars
    while (this.todoBarsContainer.firstChild) {
      this.todoBarsContainer.removeChild(this.todoBarsContainer.firstChild)
    }
    
    // Get today's date range
    const today = new Date()
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0)
    const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59)
    
    // Filter todos that have end time and overlap with today
    const todayTodos = todos.filter(todo => {
      if (!todo.endTime) return false
      
      const createTime = new Date(todo.createTime)
      const endTime = new Date(todo.endTime)
      
      // Check if the todo time range overlaps with today
      return !(endTime < startOfDay || createTime > endOfDay)
    })
    
    // Render each todo bar
    todayTodos.forEach(todo => {
      const createTime = new Date(todo.createTime)
      const endTime = new Date(todo.endTime)
      
      // Calculate position and width (in minutes from start of day)
      const startMinutes = Math.max(0, (createTime - startOfDay) / (1000 * 60))
      const endMinutes = Math.min(24 * 60, (endTime - startOfDay) / (1000 * 60))
      const durationMinutes = endMinutes - startMinutes
      
      // Skip if duration is too small
      if (durationMinutes <= 0) return
      
      // Create todo bar
      const todoBar = this.createElement('div', 'todo-bar')
      todoBar.dataset.todoId = todo.id
      todoBar.style.backgroundColor = todo.color
      todoBar.style.left = `${startMinutes * (60 / this.zoomLevel)}px`
      todoBar.style.width = `${durationMinutes * (60 / this.zoomLevel)}px`
      
      // Add title if bar is wide enough
      if (durationMinutes * (60 / this.zoomLevel) > 50) {
        const barTitle = this.createElement('div', 'todo-bar-title')
        barTitle.textContent = todo.text.substring(0, 20)
        todoBar.append(barTitle)
      }
      
      // Add hover and click events
      todoBar.addEventListener('mouseenter', (event) => {
        this._showTooltip(todo, event)
      })
      
      todoBar.addEventListener('mouseleave', () => {
        this._hideTooltip()
      })
      
      todoBar.addEventListener('click', () => {
        this._scrollToTodo(todo.id)
      })
      
      this.todoBarsContainer.append(todoBar)
    })
  }

  _showTooltip(todo, event) {
    const createTime = new Date(todo.createTime)
    const endTime = todo.endTime ? new Date(todo.endTime) : null
    
    let tooltipContent = `
      <div class="tooltip-title">${todo.text}</div>
      <div class="tooltip-info">状态: ${todo.complete ? '已完成' : '未完成'}</div>
      <div class="tooltip-info">创建时间: ${this._formatDateTime(createTime)}</div>
    `
    
    if (endTime) {
      tooltipContent += `<div class="tooltip-info">结束时间: ${this._formatDateTime(endTime)}</div>`
      
      // Calculate duration
      const durationMs = endTime - createTime
      const durationMinutes = Math.floor(durationMs / (1000 * 60))
      const hours = Math.floor(durationMinutes / 60)
      const minutes = durationMinutes % 60
      
      let durationText = ''
      if (hours > 0) {
        durationText += `${hours}小时`
      }
      if (minutes > 0) {
        durationText += `${minutes}分钟`
      }
      
      tooltipContent += `<div class="tooltip-info">持续时间: ${durationText || '0分钟'}</div>`
    }
    
    this.todoTooltip.innerHTML = tooltipContent
    this.todoTooltip.style.display = 'block'
    
    // Position tooltip
    const rect = event.target.getBoundingClientRect()
    this.todoTooltip.style.left = `${rect.left}px`
    this.todoTooltip.style.top = `${rect.bottom + 5}px`
  }

  _hideTooltip() {
    this.todoTooltip.style.display = 'none'
  }

  _formatDateTime(date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    const hours = String(date.getHours()).padStart(2, '0')
    const minutes = String(date.getMinutes()).padStart(2, '0')
    const seconds = String(date.getSeconds()).padStart(2, '0')
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
  }

  _scrollToTodo(todoId) {
    const todoElement = this.getElementById(todoId)
    if (todoElement) {
      todoElement.scrollIntoView({ behavior: 'smooth', block: 'center' })
      todoElement.classList.add('highlight')
      setTimeout(() => {
        todoElement.classList.remove('highlight')
      }, 2000)
    }
  }

  getElement(selector) {
    return document.querySelector(selector)
  }

  getElementById(id) {
    return document.getElementById(id)
  }

  get _todoText() {
    return this.input.value
  }

  _resetInput() {
    this.input.value = ''
  }

  createElement(tag, className) {
    const element = document.createElement(tag)

    if (className) element.classList.add(className)

    return element
  }

  getElement(selector) {
    const element = document.querySelector(selector)

    return element
  }

  displayTodos(todos) {
    // Delete all nodes
    while (this.todoList.firstChild) {
      this.todoList.removeChild(this.todoList.firstChild)
    }

    // Show default message
    if (todos.length === 0) {
      const p = this.createElement('p')
      p.textContent = 'Nothing to do! Add a task?'
      this.todoList.append(p)
    } else {
      // Create nodes
      todos.forEach(todo => {
        const li = this.createElement('li')
        li.id = todo.id

        const checkbox = this.createElement('input')
        checkbox.type = 'checkbox'
        checkbox.checked = todo.complete

        const span = this.createElement('span')
        span.contentEditable = true
        span.classList.add('editable')

        if (todo.complete) {
          const strike = this.createElement('s')
          strike.textContent = todo.text
          span.append(strike)
        } else {
          span.textContent = todo.text
        }

        // Create time info container
        const timeInfo = this.createElement('div', 'time-info')
        
        // Create time display for create time
        const createTimeSpan = this.createElement('span', 'create-time')
        createTimeSpan.textContent = `创建: ${todo.createTime}`
        
        // Create end time input
        const endTimeContainer = this.createElement('div', 'end-time-container')
        const endTimeLabel = this.createElement('label')
        endTimeLabel.textContent = '结束时间: '
        
        const endTimeInput = this.createElement('input')
        endTimeInput.type = 'datetime-local'
        endTimeInput.classList.add('end-time-input')
        endTimeInput.dataset.todoId = todo.id
        
        if (todo.endTime) {
          // Convert stored time to datetime-local format (YYYY-MM-DDTHH:MM)
          const endTimeDate = new Date(todo.endTime)
          const year = endTimeDate.getFullYear()
          const month = String(endTimeDate.getMonth() + 1).padStart(2, '0')
          const day = String(endTimeDate.getDate()).padStart(2, '0')
          const hours = String(endTimeDate.getHours()).padStart(2, '0')
          const minutes = String(endTimeDate.getMinutes()).padStart(2, '0')
          endTimeInput.value = `${year}-${month}-${day}T${hours}:${minutes}`
        }
        
        endTimeContainer.append(endTimeLabel, endTimeInput)
        timeInfo.append(createTimeSpan, endTimeContainer)

        const deleteButton = this.createElement('button', 'delete')
        deleteButton.textContent = 'Delete'
        li.append(checkbox, span, timeInfo, deleteButton)

        // Append nodes
        this.todoList.append(li)
      })
    }

    // Debugging
    console.log(todos)
  }

  _initLocalListeners() {
    this.todoList.addEventListener('input', event => {
      if (event.target.className === 'editable') {
        this._temporaryTodoText = event.target.innerText
      }
    })
  }

  bindAddTodo(handler) {
    this.form.addEventListener('submit', event => {
      event.preventDefault()

      if (this._todoText) {
        handler(this._todoText)
        this._resetInput()
      }
    })
  }

  bindDeleteTodo(handler) {
    this.todoList.addEventListener('click', event => {
      if (event.target.className === 'delete') {
        const id = parseInt(event.target.parentElement.id)

        handler(id)
      }
    })
  }

  bindEditTodo(handler) {
    this.todoList.addEventListener('focusout', event => {
      if (this._temporaryTodoText) {
        const id = parseInt(event.target.parentElement.id)

        handler(id, this._temporaryTodoText)
        this._temporaryTodoText = ''
      }
    })
  }

  bindToggleTodo(handler) {
    this.todoList.addEventListener('change', event => {
      if (event.target.type === 'checkbox') {
        const id = parseInt(event.target.parentElement.id)

        handler(id)
      }
    })
  }

  bindSetEndTime(handler) {
    this.todoList.addEventListener('change', event => {
      if (event.target.classList.contains('end-time-input')) {
        const id = parseInt(event.target.dataset.todoId)
        const endTimeValue = event.target.value
        
        // Convert datetime-local format to our stored format
        let endTime = null
        if (endTimeValue) {
          const endTimeDate = new Date(endTimeValue)
          const year = endTimeDate.getFullYear()
          const month = String(endTimeDate.getMonth() + 1).padStart(2, '0')
          const day = String(endTimeDate.getDate()).padStart(2, '0')
          const hours = String(endTimeDate.getHours()).padStart(2, '0')
          const minutes = String(endTimeDate.getMinutes()).padStart(2, '0')
          const seconds = String(endTimeDate.getSeconds()).padStart(2, '0')
          endTime = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
        }
        
        handler(id, endTime)
      }
    })
  }
}

/**
 * @class Controller
 *
 * Links the user input and the view output.
 *
 * @param model
 * @param view
 */
class Controller {
  constructor(model, view) {
    this.model = model
    this.view = view

    // Explicit this binding
    this.model.bindTodoListChanged(this.onTodoListChanged)
    this.view.bindAddTodo(this.handleAddTodo)
    this.view.bindEditTodo(this.handleEditTodo)
    this.view.bindDeleteTodo(this.handleDeleteTodo)
    this.view.bindToggleTodo(this.handleToggleTodo)
    this.view.bindSetEndTime(this.handleSetEndTime)

    // Display initial todos
    this.onTodoListChanged(this.model.todos)
  }

  onTodoListChanged = todos => {
    this.view.displayTodos(todos)
    this.view.renderTodoBars(todos)
  }

  handleAddTodo = todoText => {
    this.model.addTodo(todoText)
  }

  handleEditTodo = (id, todoText) => {
    this.model.editTodo(id, todoText)
  }

  handleSetEndTime = (id, endTime) => {
    this.model.setEndTime(id, endTime)
  }

  handleDeleteTodo = id => {
    this.model.deleteTodo(id)
  }

  handleToggleTodo = id => {
    this.model.toggleTodo(id)
  }
}

const app = new Controller(new Model(), new View())
