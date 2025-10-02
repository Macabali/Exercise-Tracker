require('dotenv').config()
const express = require('express')
const bodyParser = require('body-parser')
const cors = require('cors')
const mongoose = require('mongoose')

const User = require('./models/User')
const Exercise = require('./models/Exercise')

const app = express()
app.use(cors())
app.use(bodyParser.urlencoded({ extended: false }))
app.use(bodyParser.json())

const PORT = process.env.PORT || 3000

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB connected'))
  .catch(err => console.error(err))

app.get('/', (req, res) => {
  res.sendFile(process.cwd() + '/public/index.html')
})

// Create new user
app.post('/api/users', async (req, res) => {
  const username = req.body.username
  if (!username) return res.status(400).json({ error: 'username required' })
  const user = new User({ username })
  await user.save()
  res.json({ username: user.username, _id: user._id.toString() })
})

// Get all users
app.get('/api/users', async (req, res) => {
  const users = await User.find({}, { username: 1 }).exec()
  const out = users.map(u => ({ username: u.username, _id: u._id.toString() }))
  res.json(out)
})

// Add exercise
app.post('/api/users/:_id/exercises', async (req, res) => {
  const userId = req.params._id
  const description = req.body.description
  const duration = Number(req.body.duration)
  const dateStr = req.body.date

  if (!description || !duration) {
    return res.status(400).json({ error: 'description and duration required' })
  }

  let date
  if (!dateStr) {
    date = new Date()
  } else {
    date = new Date(dateStr)
    if (isNaN(date.getTime())) date = new Date()
  }

  const user = await User.findById(userId)
  if (!user) return res.status(400).json({ error: 'user not found' })

  const exercise = new Exercise({
    userId: user._id,
    description: description,
    duration: duration,
    date: date
  })
  await exercise.save()

  res.json({
    username: user.username,
    description: exercise.description,
    duration: exercise.duration,
    date: exercise.date.toDateString(),
    _id: user._id.toString()
  })
})

// Get logs with optional from, to, limit
app.get('/api/users/:_id/logs', async (req, res) => {
  const userId = req.params._id
  const from = req.query.from
  const to = req.query.to
  const limit = req.query.limit ? parseInt(req.query.limit) : null

  const user = await User.findById(userId)
  if (!user) return res.status(400).json({ error: 'user not found' })

  let filter = { userId: user._id }

  if (from || to) {
    filter.date = {}
    if (from) {
      const fromDate = new Date(from)
      if (!isNaN(fromDate.getTime())) filter.date.$gte = fromDate
    }
    if (to) {
      const toDate = new Date(to)
      if (!isNaN(toDate.getTime())) filter.date.$lte = toDate
    }
    if (Object.keys(filter.date).length === 0) delete filter.date
  }

  let query = Exercise.find(filter).sort({ date: 'asc' })
  if (limit) query = query.limit(limit)

  const exercises = await query.exec()

  const log = exercises.map(ex => ({
    description: ex.description,
    duration: ex.duration,
    date: ex.date.toDateString()
  }))

  res.json({
    username: user.username,
    count: log.length,
    _id: user._id.toString(),
    log: log
  })
})

app.listen(PORT, () => console.log('Server running on port', PORT))
